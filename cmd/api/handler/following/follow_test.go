package followinghandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockFollowingService struct {
	mock.Mock
}

func (m *MockFollowingService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockFollowingService) Follow(ctx context.Context, userId, parent string, aType model.FollowingType) error {
	args := m.Called(ctx, userId, parent, aType)
	return args.Error(0)
}

func (m *MockFollowingService) Unfollow(ctx context.Context, userId, parent string) error {
	args := m.Called(ctx, userId, parent)
	return args.Error(0)
}

func (m *MockFollowingService) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FollowedUser), args.Error(1)
}

func (m *MockFollowingService) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FollowedQuestion), args.Error(1)
}

func (m *MockFollowingService) GetFollowedIds(ctx context.Context, userId string) ([]string, error) {
	args := m.Called(ctx, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]string), args.Error(1)
}

type FollowHandlerTestSuite struct {
	suite.Suite
	handler       FollowingHandlerInterface
	mockService   *MockService
	mockFollowSvc *MockFollowingService
	mockCacheSvc  *MockCacheService
}

func (suite *FollowHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockFollowSvc = new(MockFollowingService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Following").Return(suite.mockFollowSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *FollowHandlerTestSuite) TestFollow_Success() {
	suite.mockFollowSvc.On("Follow", mock.Anything, "user-1", "parent-1", model.FollowingTypeUser).Return(nil)

	reqBody := model.FollowRequest{Parent: "parent-1", Type: model.FollowingTypeUser}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/follow", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Follow(rr, req)

	assert.Equal(suite.T(), http.StatusNoContent, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func (suite *FollowHandlerTestSuite) TestFollow_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/follow", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Follow(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *FollowHandlerTestSuite) TestFollow_Unauthorized() {
	reqBody := model.FollowRequest{Parent: "parent-1", Type: model.FollowingTypeUser}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/follow", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.Follow(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *FollowHandlerTestSuite) TestFollow_ServiceError() {
	suite.mockFollowSvc.On("Follow", mock.Anything, "user-1", "parent-1", model.FollowingTypeUser).Return(errors.New("service error"))

	reqBody := model.FollowRequest{Parent: "parent-1", Type: model.FollowingTypeUser}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/follow", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Follow(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockFollowSvc.AssertExpectations(suite.T())
}

func TestFollowHandler(t *testing.T) {
	suite.Run(t, new(FollowHandlerTestSuite))
}
