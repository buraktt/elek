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

type ChatServiceTestSuite struct {
	suite.Suite
	chatService    ChatServiceInterface
	mockData       *datamocks.MockData
	mockChatRepo   *datamocks.MockChatRepository
}

func (suite *ChatServiceTestSuite) SetupTest() {
	os.Setenv("S3_PUBLIC_URL", "https://example.com")

	suite.mockData = new(datamocks.MockData)
	suite.mockChatRepo = new(datamocks.MockChatRepository)

	suite.mockData.On("Chat").Return(suite.mockChatRepo)

	suite.chatService = NewChatService(suite.mockData)
}

func (suite *ChatServiceTestSuite) TestCreateChat_Success() {
	suite.mockChatRepo.On("CreateChat", mock.Anything, mock.AnythingOfType("*model.Chat")).Return(nil)

	ctx := context.WithValue(context.Background(), "userId", "user-1")
	chat, err := suite.chatService.CreateChat(ctx, []string{"user-1", "user-2"})

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), chat)
	assert.Len(suite.T(), chat.Participants, 2)
	suite.mockChatRepo.AssertExpectations(suite.T())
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

	msg, err := suite.chatService.CreateMessage(context.Background(), "chat-1", "user-1", "Hello")

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), msg)
	assert.Equal(suite.T(), "Hello", msg.Content)
	suite.mockChatRepo.AssertExpectations(suite.T())
}

func TestChatService(t *testing.T) {
	suite.Run(t, new(ChatServiceTestSuite))
}
