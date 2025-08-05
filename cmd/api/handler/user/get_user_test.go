package userhandler

import (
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

type GetUserHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *GetUserHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *GetUserHandlerTestSuite) TestGetUser_Success() {
	expectedUser := &model.UserProfile{UserResponse: model.UserResponse{Name: "Test User"}}
	suite.mockUserSvc.On("GetUser", "user-2", "user-1").Return(expectedUser, nil)

	req := httptest.NewRequest(http.MethodGet, "/user/user-2", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetUser(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualUser model.UserProfile
	err := json.NewDecoder(rr.Body).Decode(&actualUser)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), *expectedUser, actualUser)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *GetUserHandlerTestSuite) TestGetUser_InvalidMethod() {
	req := httptest.NewRequest(http.MethodPost, "/user/user-2", nil)
	rr := httptest.NewRecorder()

	suite.handler.GetUser(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *GetUserHandlerTestSuite) TestGetUser_NotFound() {
	suite.mockUserSvc.On("GetUser", "user-2", "user-1").Return(nil, model.ErrUserNotFound)

	req := httptest.NewRequest(http.MethodGet, "/user/user-2", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetUser(rr, req)

	assert.Equal(suite.T(), http.StatusNotFound, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *GetUserHandlerTestSuite) TestGetUser_ServiceError() {
	suite.mockUserSvc.On("GetUser", "user-2", "user-1").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/user/user-2", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.GetUser(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestGetUserHandler(t *testing.T) {
	suite.Run(t, new(GetUserHandlerTestSuite))
}
