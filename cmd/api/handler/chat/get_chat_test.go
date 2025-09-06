package chathandler

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type GetChatHandlerTestSuite struct {
	suite.Suite
	handler      ChatHandlerInterface
	mockService  *MockService
	mockChatSvc  *MockChatService
	mockCacheSvc *MockCacheService
}

func (suite *GetChatHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetChatHandlerTestSuite) TestGetChat_Success() {
	expectedChat := &model.Chat{
		ID:           "chat-1",
		Participants: []model.Participant{},
		CreatedAt:    time.Date(1, time.January, 1, 0, 0, 0, 0, time.UTC),
		UpdatedAt:    time.Date(1, time.January, 1, 0, 0, 0, 0, time.UTC),
	}
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(expectedChat, nil)

	req := httptest.NewRequest(http.MethodGet, "/chat/chat-1", nil)
	req.SetPathValue("chatId", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetChat(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualChat model.Chat
	err := json.UnmarshalRead(rr.Body, &actualChat)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), *expectedChat, actualChat)

	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *GetChatHandlerTestSuite) TestGetChat_NotFound() {
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(nil, errors.New("not found"))

	req := httptest.NewRequest(http.MethodGet, "/chat/chat-1", nil)
	req.SetPathValue("chatId", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetChat(rr, req)

	assert.Equal(suite.T(), http.StatusNotFound, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func TestGetChatHandler(t *testing.T) {
	suite.Run(t, new(GetChatHandlerTestSuite))
}
