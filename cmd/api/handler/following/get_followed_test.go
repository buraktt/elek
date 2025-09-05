package followinghandler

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

type GetFollowedHandlerTestSuite struct {
	suite.Suite
	handler       FollowingHandlerInterface
	mockService   *MockService
	mockFollowSvc *MockFollowingService
	mockCacheSvc  *MockCacheService
}

func (suite *GetFollowedHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockFollowSvc = new(MockFollowingService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Following").Return(suite.mockFollowSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Users_Success() {
	expectedUsers := []model.FollowedUser{{UserId: "user-2"}}
	suite.mockFollowSvc.On("GetFollowedUsers", mock.Anything, "user-1", "", "", 10).Return(expectedUsers, nil)

	req := httptest.NewRequest(http.MethodGet, "/followed/user", nil)
	req.SetPathValue("type", "user")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualUsers []model.FollowedUser
	err := json.UnmarshalRead(rr.Body, &actualUsers)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedUsers, actualUsers)

	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Questions_Success() {
	expectedQuestions := []model.FollowedQuestion{{QuestionId: "q-1"}}
	suite.mockFollowSvc.On("GetFollowedQuestions", mock.Anything, "user-1", "", "", 10).Return(expectedQuestions, nil)

	req := httptest.NewRequest(http.MethodGet, "/followed/question", nil)
	req.SetPathValue("type", "question")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualQuestions []model.FollowedQuestion
	err := json.UnmarshalRead(rr.Body, &actualQuestions)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedQuestions, actualQuestions)

	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_InvalidType() {
	req := httptest.NewRequest(http.MethodGet, "/followed/invalid", nil)
	req.SetPathValue("type", "invalid")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_EmptyType() {
	req := httptest.NewRequest(http.MethodGet, "/followed/", nil)
	req.SetPathValue("type", "")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Unauthorized() {
	req := httptest.NewRequest(http.MethodGet, "/followed/user", nil)
	req.SetPathValue("type", "user")
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Users_ServiceError() {
	suite.mockFollowSvc.On("GetFollowedUsers", mock.Anything, "user-1", "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/followed/user", nil)
	req.SetPathValue("type", "user")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Questions_ServiceError() {
	suite.mockFollowSvc.On("GetFollowedQuestions", mock.Anything, "user-1", "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/followed/question", nil)
	req.SetPathValue("type", "question")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Users_WithAfter() {
	expectedUsers := []model.FollowedUser{{UserId: "user-2"}}
	suite.mockFollowSvc.On("GetFollowedUsers", mock.Anything, "user-1", "", "after-1", 10).Return(expectedUsers, nil)

	req := httptest.NewRequest(http.MethodGet, "/followed/user?after=after-1", nil)
	req.SetPathValue("type", "user")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *GetFollowedHandlerTestSuite) TestGetFollowed_Questions_WithBefore() {
	expectedQuestions := []model.FollowedQuestion{{QuestionId: "q-1"}}
	suite.mockFollowSvc.On("GetFollowedQuestions", mock.Anything, "user-1", "before-1", "", 10).Return(expectedQuestions, nil)

	req := httptest.NewRequest(http.MethodGet, "/followed/question?before=before-1", nil)
	req.SetPathValue("type", "question")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetFollowed(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func TestGetFollowedHandler(t *testing.T) {
	suite.Run(t, new(GetFollowedHandlerTestSuite))
}
