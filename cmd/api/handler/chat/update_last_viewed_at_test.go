package chathandler

import (
	"context"
	"elek/api/pkg/model"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type UpdateLastViewedAtHandlerTestSuite struct {
	suite.Suite
	handler      ChatHandlerInterface
	mockService  *MockService
	mockChatSvc  *MockChatService
	mockCacheSvc *MockCacheService
}

func (suite *UpdateLastViewedAtHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockChatSvc = new(MockChatService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Chat").Return(suite.mockChatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *UpdateLastViewedAtHandlerTestSuite) TestUpdateLastViewedAt_Success() {
	suite.mockChatSvc.On("UpdateLastViewedAt", mock.Anything, "chat-1", "user-1").Return(nil)

	req := httptest.NewRequest(http.MethodPost, "/chat/chat-1/view", nil)
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateLastViewedAt(rr, req)

	assert.Equal(suite.T(), http.StatusNoContent, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func (suite *UpdateLastViewedAtHandlerTestSuite) TestUpdateLastViewedAt_ServiceError() {
	suite.mockChatSvc.On("UpdateLastViewedAt", mock.Anything, "chat-1", "user-1").Return(errors.New("service error"))

	req := httptest.NewRequest(http.MethodPost, "/chat/chat-1/view", nil)
	req.SetPathValue("id", "chat-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateLastViewedAt(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockChatSvc.AssertExpectations(suite.T())
}

func TestUpdateLastViewedAtHandler(t *testing.T) {
	suite.Run(t, new(UpdateLastViewedAtHandlerTestSuite))
}
