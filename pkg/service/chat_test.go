package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

// MockPublisherService is a mock for PublisherService
type MockPublisherService struct {
	mock.Mock
}

func (m *MockPublisherService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockPublisherService) Publish(task string, payload map[string]any) error {
	args := m.Called(task, payload)
	return args.Error(0)
}

type ChatServiceTestSuite struct {
	suite.Suite
	chatService         ChatServiceInterface
	mockData            *datamocks.MockData
	mockChatRepo        *datamocks.MockChatRepository
	mockBlockedUserRepo *datamocks.MockBlockedUserRepository
	mockSvc             *MockService
}

func (suite *ChatServiceTestSuite) SetupTest() {
	os.Setenv("S3_PUBLIC_URL", "https://example.com")

	suite.mockData = new(datamocks.MockData)
	suite.mockChatRepo = new(datamocks.MockChatRepository)
	suite.mockBlockedUserRepo = new(datamocks.MockBlockedUserRepository)

	suite.mockData.On("Chat").Return(suite.mockChatRepo)
	suite.mockData.On("BlockedUser").Return(suite.mockBlockedUserRepo)

	suite.chatService = NewChatService(suite.mockData)

	// mock service locator
	suite.mockSvc = new(MockService)
	blockedUserService := NewBlockedUserService(suite.mockData)
	mockPublisher := new(MockPublisherService)
	mockPublisher.On("Publish", mock.Anything, mock.Anything).Return(nil)
	suite.mockSvc.On("BlockedUser").Return(blockedUserService)
	suite.mockSvc.On("Publisher").Return(mockPublisher)

	// default mock vote and user services to satisfy similarity/threshold checks
	mockVote := new(MockVoteService)
	mockUserSvc := new(MockUserService)

	// by default, return 100 similarity and a recipient user with 0 threshold
	mockVote.On("GetSimilarity", mock.Anything, mock.Anything, mock.Anything).Return(&model.SimilarityResponse{Similarity: 100}, nil)
	mockUserSvc.On("GetUserByID", mock.Anything, mock.Anything).Return(&model.User{ChatThreshold: 0}, nil)

	suite.mockSvc.On("Vote").Return(mockVote)
	suite.mockSvc.On("User").Return(mockUserSvc)
	suite.chatService.SetSvc(suite.mockSvc)
}

func (suite *ChatServiceTestSuite) TestCreateChat_Success_NewChat() {
	suite.mockBlockedUserRepo.On("IsBlocked", mock.Anything, "user-1", "user-2").Return(false, nil)
	suite.mockBlockedUserRepo.On("IsBlocked", mock.Anything, "user-2", "user-1").Return(false, nil)
	suite.mockChatRepo.On("GetByParticipants", mock.Anything, []string{"user-1", "user-2"}).Return(nil, nil)
	suite.mockChatRepo.On("CreateChat", mock.Anything, mock.AnythingOfType("*model.Chat")).Return(nil)
	suite.mockChatRepo.On("CreateMessage", mock.Anything, mock.AnythingOfType("*model.Message")).Return(nil)

	ctx := context.WithValue(context.Background(), model.UserIDKey, "user-1")
	chat, err := suite.chatService.CreateChat(ctx, "user-2", "Hello")

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), chat)
	assert.Len(suite.T(), chat.Participants, 2)
	suite.mockChatRepo.AssertExpectations(suite.T())
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func (suite *ChatServiceTestSuite) TestCreateChat_Success_ExistingChat() {
	existingChat := &model.Chat{ID: "chat-1"}
	suite.mockBlockedUserRepo.On("IsBlocked", mock.Anything, "user-1", "user-2").Return(false, nil)
	suite.mockBlockedUserRepo.On("IsBlocked", mock.Anything, "user-2", "user-1").Return(false, nil)
	suite.mockChatRepo.On("GetByParticipants", mock.Anything, []string{"user-1", "user-2"}).Return(existingChat, nil)
	suite.mockChatRepo.On("CreateMessage", mock.Anything, mock.AnythingOfType("*model.Message")).Return(nil)

	ctx := context.WithValue(context.Background(), model.UserIDKey, "user-1")
	chat, err := suite.chatService.CreateChat(ctx, "user-2", "Hello")

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), chat)
	assert.Equal(suite.T(), "chat-1", chat.ID)
	suite.mockChatRepo.AssertExpectations(suite.T())
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func (suite *ChatServiceTestSuite) TestCreateChat_Blocked() {
	suite.mockBlockedUserRepo.On("IsBlocked", mock.Anything, "user-1", "user-2").Return(true, nil)

	ctx := context.WithValue(context.Background(), model.UserIDKey, "user-1")
	_, err := suite.chatService.CreateChat(ctx, "user-2", "Hello")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), model.ErrBlocked, err)
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func (suite *ChatServiceTestSuite) TestCreateChat_SelfChat() {
	ctx := context.WithValue(context.Background(), model.UserIDKey, "user-1")
	_, err := suite.chatService.CreateChat(ctx, "user-1", "Hello")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), model.ErrCannotChatWithSelf, err)
}

func (suite *ChatServiceTestSuite) TestGetChat_Success() {
	expectedChat := &model.Chat{ID: "chat-1"}
	suite.mockChatRepo.On("GetChat", mock.Anything, "chat-1", "user-1").Return(expectedChat, nil)

	chat, err := suite.chatService.GetChat(context.Background(), "chat-1", "user-1")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedChat, chat)
	suite.mockChatRepo.AssertExpectations(suite.T())
}

func (suite *ChatServiceTestSuite) TestGetMessages_Success() {
	expectedMessages := []model.Message{
		{ID: "msg-1", Content: "Hello"},
	}
	suite.mockChatRepo.On("GetMessages", mock.Anything, "chat-1", (*string)(nil)).Return(expectedMessages, nil)

	messages, err := suite.chatService.GetMessages(context.Background(), "chat-1", nil)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedMessages, messages)
	suite.mockChatRepo.AssertExpectations(suite.T())
}

func (suite *ChatServiceTestSuite) TestCreateMessage_Success() {
	suite.mockChatRepo.On("CreateMessage", mock.Anything, mock.AnythingOfType("*model.Message")).Return(nil)

	msg, err := suite.chatService.CreateMessage(context.Background(), "chat-1", "user-1", "Hello", nil)

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), msg)
	assert.Equal(suite.T(), "Hello", msg.Content)
	suite.mockChatRepo.AssertExpectations(suite.T())
}

func TestChatService(t *testing.T) {
	suite.Run(t, new(ChatServiceTestSuite))
}
