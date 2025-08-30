package chathandler

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type GetMessagesHandlerTestSuite struct {
	suite.Suite
	handler      ChatHandlerInterface
	mockService  *MockService
	mockChatSvc  *MockChatService
	mockCacheSvc *MockCacheService
}

func (suite *GetMessagesHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetMessagesHandlerTestSuite) TestGetMessages_Success() {
	expectedMessages := []model.Message{
		{ID: "msg-1"},
		{ID: "msg-2"},
	}
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(&model.Chat{}, nil)
	suite.mockChatSvc.On("GetMessages", mock.Anything, "chat-1", (*string)(nil)).Return(expectedMessages, nil)

	req := httptest.NewRequest(http.MethodGet, "/chat/chat-1/messages", nil)
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMessages(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualMessages []model.Message
	err := json.UnmarshalRead(rr.Body, &actualMessages)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedMessages, actualMessages)

	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *GetMessagesHandlerTestSuite) TestGetMessages_ChatNotFound() {
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(nil, errors.New("not found"))

	req := httptest.NewRequest(http.MethodGet, "/chat/chat-1/messages", nil)
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMessages(rr, req)

	assert.Equal(suite.T(), http.StatusNotFound, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *GetMessagesHandlerTestSuite) TestGetMessages_ServiceError() {
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(&model.Chat{}, nil)
	suite.mockChatSvc.On("GetMessages", mock.Anything, "chat-1", (*string)(nil)).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/chat/chat-1/messages", nil)
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetMessages(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func TestGetMessagesHandler(t *testing.T) {
	suite.Run(t, new(GetMessagesHandlerTestSuite))
}
