package service

import (
	"bytes"
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"image"
	"image/color"
	"image/png"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/aws/aws-sdk-go/service/sqs"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

// MockNotificationService is a mock for testing
type MockNotificationService struct {
	mock.Mock
}

func (m *MockNotificationService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockNotificationService) SendChatNotification(ctx context.Context, chatID, senderID, messageContent string) error {
	args := m.Called(ctx, chatID, senderID, messageContent)
	return args.Error(0)
}

func (m *MockNotificationService) SendNotificationToTokens(ctx context.Context, tokens []*model.DeviceToken, title, body string, data map[string]string) error {
	args := m.Called(ctx, tokens, title, body, data)
	return args.Error(0)
}

type ConsumerServiceTestSuite struct {
	suite.Suite
	consumerService     *ConsumerService
	mockData            *datamocks.MockData
	mockVoteRepo        *datamocks.MockVoteRepository
	mockImageSvc        *MockImageService
	mockS3Svc           *MockS3Service
	mockQdrantSvc       *MockQdrantService
	mockChatSvc         *MockChatService
	mockUserSvc         *MockUserService
	mockDeviceTokenSvc  *MockDeviceTokenService
	mockService         *MockService
	mockNotificationSvc *MockNotificationService
}

func (suite *ConsumerServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockVoteRepo = new(datamocks.MockVoteRepository)
	suite.mockImageSvc = new(MockImageService)
	suite.mockS3Svc = new(MockS3Service)
	suite.mockQdrantSvc = new(MockQdrantService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockDeviceTokenSvc = new(MockDeviceTokenService)
	suite.mockService = new(MockService)
	suite.mockNotificationSvc = new(MockNotificationService)

	suite.mockData.On("Vote").Return(suite.mockVoteRepo)

	suite.consumerService = &ConsumerService{
		data:     suite.mockData,
		sqsSvc:   &sqs.SQS{},
		queueURL: "test-queue",
	}

	suite.mockService.On("Image").Return(suite.mockImageSvc)
	suite.mockService.On("S3").Return(suite.mockS3Svc)
	suite.mockService.On("Qdrant").Return(suite.mockQdrantSvc)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.mockService.On("DeviceToken").Return(suite.mockDeviceTokenSvc)
	suite.mockService.On("Notification").Return(suite.mockNotificationSvc)

	suite.consumerService.SetSvc(suite.mockService)
	suite.consumerService.taskHandlers = map[string]func(ctx context.Context, message map[string]any) error{
		TaskCreateThumbnail:      suite.consumerService.createThumbnail,
		TaskResetVoteVectors:     suite.consumerService.resetVoteVectors,
		TaskSyncVoteVectors:      suite.consumerService.syncVoteVectors,
		TaskSendChatNotification: suite.consumerService.sendChatNotification,
	}
}

func (suite *ConsumerServiceTestSuite) TestCreateThumbnail_Success() {
	// Create a dummy image
	img := image.NewRGBA(image.Rect(0, 0, 10, 10))
	for x := 0; x < 10; x++ {
		for y := 0; y < 10; y++ {
			img.Set(x, y, color.White)
		}
	}
	var buf bytes.Buffer
	png.Encode(&buf, img)

	uploadedAt := time.Now()
	suite.mockImageSvc.On("GetImage", mock.Anything, "img-1").Return(&model.Image{ID: "img-1", Path: "path/to/img.png", UploadedAt: &uploadedAt}, nil)
	suite.mockS3Svc.On("DownloadFile", mock.Anything, "path/to/img.png").Return(buf.Bytes(), nil)
	suite.mockS3Svc.On("UploadFile", mock.Anything, mock.Anything, "image/jpeg", mock.Anything).Return(&s3.PutObjectOutput{}, nil)
	suite.mockImageSvc.On("UpdateImage", mock.Anything, mock.Anything, "img-1", true, mock.Anything, mock.AnythingOfType("*string")).Return(&model.Image{}, nil)

	message := map[string]any{
		"payload": map[string]any{
			"imageId": "img-1",
		},
	}
	err := suite.consumerService.createThumbnail(context.Background(), message)

	assert.NoError(suite.T(), err)
	suite.mockImageSvc.AssertExpectations(suite.T())
	suite.mockS3Svc.AssertExpectations(suite.T())
}

func (suite *ConsumerServiceTestSuite) TestSendChatNotification_Success() {
	// Mock chat with participants
	chat := &model.Chat{
		ID: "chat-1",
		Participants: []model.Participant{
			{UserID: "sender-1", Name: "Sender"},
			{UserID: "receiver-1", Name: "Receiver"},
		},
	}

	// Mock user
	user := &model.User{
		ID:   "sender-1",
		Name: "Sender",
	}

	// Mock device tokens
	tokens := []*model.DeviceToken{
		{Token: "device-token-1"},
	}

	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "sender-1").Return(chat, nil)
	suite.mockUserSvc.On("GetUserByID", mock.Anything, "sender-1").Return(user, nil)
	suite.mockDeviceTokenSvc.On("GetUserTokens", mock.Anything, "receiver-1").Return(tokens, nil)
	suite.mockNotificationSvc.On("SendNotificationToTokens", mock.Anything, tokens, "Sender", "Hello world", mock.AnythingOfType("map[string]string")).Return(nil)

	message := map[string]any{
		"payload": map[string]any{
			"chatId":         "chat-1",
			"senderId":       "sender-1",
			"messageContent": "Hello world",
		},
	}
	err := suite.consumerService.sendChatNotification(context.Background(), message)

	assert.NoError(suite.T(), err)
	suite.mockChatSvc.AssertExpectations(suite.T())
	suite.mockUserSvc.AssertExpectations(suite.T())
	suite.mockDeviceTokenSvc.AssertExpectations(suite.T())
	suite.mockNotificationSvc.AssertExpectations(suite.T())
}

func TestConsumerService(t *testing.T) {
	suite.Run(t, new(ConsumerServiceTestSuite))
}
