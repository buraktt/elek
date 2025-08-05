package blockeduserhandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockBlockedUserService struct {
	mock.Mock
}

func (m *MockBlockedUserService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockBlockedUserService) BlockUser(userId, blockedUserId string) error {
	args := m.Called(userId, blockedUserId)
	return args.Error(0)
}

func (m *MockBlockedUserService) RemoveBlock(userId, blockedUserId string) error {
	args := m.Called(userId, blockedUserId)
	return args.Error(0)
}

func (m *MockBlockedUserService) GetBlockedUsers(userId, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	args := m.Called(userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.BlockedUserWithUser), args.Error(1)
}

func (m *MockBlockedUserService) IsBlocked(userId, blockedUserId string) (bool, error) {
	args := m.Called(userId, blockedUserId)
	return args.Bool(0), args.Error(1)
}

func (m *MockBlockedUserService) IsBlockedAny(userId string, userIds []string) (bool, error) {
	args := m.Called(userId, userIds)
	return args.Bool(0), args.Error(1)
}

type BlockUserHandlerTestSuite struct {
	suite.Suite
	handler        BlockedUserHandlerInterface
	mockService    *MockService
	mockBlockedSvc *MockBlockedUserService
	mockCacheSvc   *MockCacheService
}

func (suite *BlockUserHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockBlockedSvc = new(MockBlockedUserService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("BlockedUser").Return(suite.mockBlockedSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *BlockUserHandlerTestSuite) TestBlockUser_Success() {
	suite.mockBlockedSvc.On("BlockUser", "user-1", "user-2").Return(nil)

	reqBody := model.BlockUserRequest{BlockedUserID: "user-2"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/block", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.BlockUser(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockBlockedSvc.AssertExpectations(suite.T())
}

func (suite *BlockUserHandlerTestSuite) TestBlockUser_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/block", nil)
	rr := httptest.NewRecorder()

	suite.handler.BlockUser(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *BlockUserHandlerTestSuite) TestBlockUser_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/block", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.BlockUser(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *BlockUserHandlerTestSuite) TestBlockUser_ServiceError() {
	suite.mockBlockedSvc.On("BlockUser", "user-1", "user-2").Return(errors.New("service error"))

	reqBody := model.BlockUserRequest{BlockedUserID: "user-2"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/block", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.BlockUser(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockBlockedSvc.AssertExpectations(suite.T())
}

func TestBlockUserHandler(t *testing.T) {
	suite.Run(t, new(BlockUserHandlerTestSuite))
}
