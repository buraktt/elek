package userhandler

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"elek/api/pkg/model"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type DeleteAccountTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *DeleteAccountTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *DeleteAccountTestSuite) TestDeleteAccount_Success() {
	suite.mockUserSvc.On("DeleteAccount", mock.Anything, "user123").Return(nil)

	req := httptest.NewRequest(http.MethodDelete, "/user/account", nil)
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	suite.handler.DeleteAccount(rr, req)

	assert.Equal(suite.T(), http.StatusNoContent, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *DeleteAccountTestSuite) TestDeleteAccount_ServiceError() {
	suite.mockUserSvc.On("DeleteAccount", mock.Anything, "user123").Return(errors.New("service error"))

	req := httptest.NewRequest(http.MethodDelete, "/user/account", nil)
	req = req.WithContext(context.WithValue(req.Context(), model.UserIDKey, "user123"))
	rr := httptest.NewRecorder()

	suite.handler.DeleteAccount(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestDeleteAccount(t *testing.T) {
	suite.Run(t, new(DeleteAccountTestSuite))
}
