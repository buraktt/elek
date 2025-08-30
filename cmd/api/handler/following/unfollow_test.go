package followinghandler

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

type UnfollowHandlerTestSuite struct {
	suite.Suite
	handler       FollowingHandlerInterface
	mockService   *MockService
	mockFollowSvc *MockFollowingService
	mockCacheSvc  *MockCacheService
}

func (suite *UnfollowHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockFollowSvc = new(MockFollowingService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Following").Return(suite.mockFollowSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *UnfollowHandlerTestSuite) TestUnfollow_Success() {
	suite.mockFollowSvc.On("Unfollow", mock.Anything, "user-1", "parent-1").Return(nil)

	reqBody := model.FollowRequest{Parent: "parent-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/unfollow", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Unfollow(rr, req)

	assert.Equal(suite.T(), http.StatusNoContent, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *UnfollowHandlerTestSuite) TestUnfollow_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/unfollow", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Unfollow(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *UnfollowHandlerTestSuite) TestUnfollow_Unauthorized() {
	reqBody := model.FollowRequest{Parent: "parent-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/unfollow", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.Unfollow(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *UnfollowHandlerTestSuite) TestUnfollow_ServiceError() {
	suite.mockFollowSvc.On("Unfollow", mock.Anything, "user-1", "parent-1").Return(errors.New("service error"))

	reqBody := model.FollowRequest{Parent: "parent-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/unfollow", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Unfollow(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func TestUnfollowHandler(t *testing.T) {
	suite.Run(t, new(UnfollowHandlerTestSuite))
}
