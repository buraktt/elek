package chathandler

import (
	"bytes"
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

type CreateMessageHandlerTestSuite struct {
	suite.Suite
	handler      ChatHandlerInterface
	mockService  *MockService
	mockChatSvc  *MockChatService
	mockCacheSvc *MockCacheService
}

func (suite *CreateMessageHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *CreateMessageHandlerTestSuite) TestCreateMessage_Success() {
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(&model.Chat{}, nil)
	suite.mockChatSvc.On("CreateMessage", mock.Anything, "chat-1", "user-1", "Hello", (*string)(nil)).Return(&model.Message{Content: "Hello"}, nil)

	reqBody := CreateMessageRequest{Content: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chat/chat-1/messages/create", bytes.NewReader(body))
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateMessage(rr, req)

	assert.Equal(suite.T(), http.StatusCreated, rr.Code)

	var res model.Message
	err := json.UnmarshalRead(rr.Body, &res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "Hello", res.Content)

	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *CreateMessageHandlerTestSuite) TestCreateMessage_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/chat/chat-1/messages/create", bytes.NewReader([]byte("invalid json")))
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateMessage(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *CreateMessageHandlerTestSuite) TestCreateMessage_ChatNotFound() {
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(nil, errors.New("not found"))

	reqBody := CreateMessageRequest{Content: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chat/chat-1/messages/create", bytes.NewReader(body))
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateMessage(rr, req)

	assert.Equal(suite.T(), http.StatusNotFound, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *CreateMessageHandlerTestSuite) TestCreateMessage_ServiceError() {
	suite.mockChatSvc.On("GetChat", mock.Anything, "chat-1", "user-1").Return(&model.Chat{}, nil)
	suite.mockChatSvc.On("CreateMessage", mock.Anything, "chat-1", "user-1", "Hello", (*string)(nil)).Return(nil, errors.New("service error"))

	reqBody := CreateMessageRequest{Content: "Hello"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/chat/chat-1/messages/create", bytes.NewReader(body))
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.CreateMessage(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func TestCreateMessageHandler(t *testing.T) {
	suite.Run(t, new(CreateMessageHandlerTestSuite))
}
