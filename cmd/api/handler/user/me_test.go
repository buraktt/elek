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

type MeHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *MeHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *MeHandlerTestSuite) TestMe_Success() {
	expectedUser := &model.User{ID: "user-1", Name: "Test User"}
	suite.mockUserSvc.On("GetMe", "user-1").Return(expectedUser, nil)

	req := httptest.NewRequest(http.MethodGet, "/users/me", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Me(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res model.MeResponse
	err := json.NewDecoder(rr.Body).Decode(&res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "user-1", res.ID)
	assert.Equal(suite.T(), "Test User", res.Name)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *MeHandlerTestSuite) TestMe_InvalidMethod() {
	req := httptest.NewRequest(http.MethodPost, "/users/me", nil)
	rr := httptest.NewRecorder()

	suite.handler.Me(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *MeHandlerTestSuite) TestMe_ServiceError() {
	suite.mockUserSvc.On("GetMe", "user-1").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/users/me", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Me(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestMeHandler(t *testing.T) {
	suite.Run(t, new(MeHandlerTestSuite))
}
