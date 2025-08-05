package blockeduserhandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
)

type RemoveBlockHandlerTestSuite struct {
	suite.Suite
	handler        BlockedUserHandlerInterface
	mockService    *MockService
	mockBlockedSvc *MockBlockedUserService
	mockCacheSvc   *MockCacheService
}

func (suite *RemoveBlockHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockBlockedSvc = new(MockBlockedUserService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("BlockedUser").Return(suite.mockBlockedSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *RemoveBlockHandlerTestSuite) TestRemoveBlock_Success() {
	suite.mockBlockedSvc.On("RemoveBlock", "user-1", "user-2").Return(nil)

	reqBody := model.BlockUserRequest{BlockedUserID: "user-2"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/unblock", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.RemoveBlock(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockBlockedSvc.AssertExpectations(suite.T())
}

func (suite *RemoveBlockHandlerTestSuite) TestRemoveBlock_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/unblock", nil)
	rr := httptest.NewRecorder()

	suite.handler.RemoveBlock(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *RemoveBlockHandlerTestSuite) TestRemoveBlock_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/unblock", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.RemoveBlock(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *RemoveBlockHandlerTestSuite) TestRemoveBlock_ServiceError() {
	suite.mockBlockedSvc.On("RemoveBlock", "user-1", "user-2").Return(errors.New("service error"))

	reqBody := model.BlockUserRequest{BlockedUserID: "user-2"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/unblock", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.RemoveBlock(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockBlockedSvc.AssertExpectations(suite.T())
}

func TestRemoveBlockHandler(t *testing.T) {
	suite.Run(t, new(RemoveBlockHandlerTestSuite))
}
