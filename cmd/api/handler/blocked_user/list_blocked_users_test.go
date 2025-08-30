package blockeduserhandler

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

type ListBlockedUsersHandlerTestSuite struct {
	suite.Suite
	handler        BlockedUserHandlerInterface
	mockService    *MockService
	mockBlockedSvc *MockBlockedUserService
	mockCacheSvc   *MockCacheService
}

func (suite *ListBlockedUsersHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockBlockedSvc = new(MockBlockedUserService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("BlockedUser").Return(suite.mockBlockedSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *ListBlockedUsersHandlerTestSuite) TestListBlockedUsers_Success() {
	expectedBlockedUsers := []model.BlockedUserWithUser{
		{BlockedUserID: "user-2"},
		{BlockedUserID: "user-3"},
	}
	suite.mockBlockedSvc.On("GetBlockedUsers", mock.Anything, "user-1", "", "", 10).Return(expectedBlockedUsers, nil)

	req := httptest.NewRequest(http.MethodGet, "/blocked", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.ListBlockedUsers(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualBlockedUsers []model.BlockedUserWithUser
	err := json.UnmarshalRead(rr.Body, &actualBlockedUsers)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBlockedUsers, actualBlockedUsers)

	suite.mockBlockedSvc.AssertExpectations(suite.T())
}

func (suite *ListBlockedUsersHandlerTestSuite) TestListBlockedUsers_ServiceError() {
	suite.mockBlockedSvc.On("GetBlockedUsers", mock.Anything, "user-1", "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/blocked", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.ListBlockedUsers(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockBlockedSvc.AssertExpectations(suite.T())
}

func TestListBlockedUsersHandler(t *testing.T) {
	suite.Run(t, new(ListBlockedUsersHandlerTestSuite))
}
