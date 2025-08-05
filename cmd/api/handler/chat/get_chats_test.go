package chathandler

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type GetChatsHandlerTestSuite struct {
	suite.Suite
	handler      ChatHandlerInterface
	mockService  *MockService
	mockChatSvc  *MockChatService
	mockCacheSvc *MockCacheService
}

func (suite *GetChatsHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetChatsHandlerTestSuite) TestGetChats_Success() {
	expectedChats := []model.Chat{
		{ID: "chat-1"},
		{ID: "chat-2"},
	}
	suite.mockChatSvc.On("GetChats", mock.Anything, "user-1", (*string)(nil)).Return(expectedChats, nil)

	req := httptest.NewRequest(http.MethodGet, "/chats", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetChats(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualChats []model.Chat
	err := json.NewDecoder(rr.Body).Decode(&actualChats)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedChats, actualChats)

	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *GetChatsHandlerTestSuite) TestGetChats_ServiceError() {
	suite.mockChatSvc.On("GetChats", mock.Anything, "user-1", (*string)(nil)).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/chats", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetChats(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func TestGetChatsHandler(t *testing.T) {
	suite.Run(t, new(GetChatsHandlerTestSuite))
}
