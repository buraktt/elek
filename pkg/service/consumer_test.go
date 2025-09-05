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

type ConsumerServiceTestSuite struct {
	suite.Suite
	consumerService     *ConsumerService
	mockData            *datamocks.MockData
	mockVoteRepo        *datamocks.MockVoteRepository
	mockImageSvc        *MockImageService
	mockS3Svc           *MockS3Service
	mockQdrantSvc       *MockQdrantService
	mockService         *MockService
	mockNotificationSvc *MockNotificationService
}

func (suite *ConsumerServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockVoteRepo = new(datamocks.MockVoteRepository)
	suite.mockImageSvc = new(MockImageService)
	suite.mockS3Svc = new(MockS3Service)
	suite.mockQdrantSvc = new(MockQdrantService)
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
	suite.mockService.On("Notification").Return(suite.mockNotificationSvc)

	suite.consumerService.SetSvc(suite.mockService)
	suite.consumerService.taskHandlers = map[string]func(ctx context.Context, message map[string]any) error{
		"createThumbnail":      suite.consumerService.createThumbnail,
		"resetVoteVectors":     suite.consumerService.resetVoteVectors,
		"syncVoteVectors":      suite.consumerService.syncVoteVectors,
		"sendChatNotification": suite.consumerService.sendChatNotification,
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
	suite.mockNotificationSvc.On("SendChatNotification", mock.Anything, "chat-1", "sender-1", "Hello world").Return(nil)

	message := map[string]any{
		"payload": map[string]any{
			"chatId":         "chat-1",
			"senderId":       "sender-1",
			"messageContent": "Hello world",
		},
	}
	err := suite.consumerService.sendChatNotification(context.Background(), message)

	assert.NoError(suite.T(), err)
	suite.mockNotificationSvc.AssertExpectations(suite.T())
}

func TestConsumerService(t *testing.T) {
	suite.Run(t, new(ConsumerServiceTestSuite))
}
