package userhandler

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

type RemoveProfileImageHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *RemoveProfileImageHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *RemoveProfileImageHandlerTestSuite) TestRemoveProfileImage_Success() {
	suite.mockUserSvc.On("RemoveProfileImage", mock.Anything, "user-1").Return(nil)

	req := httptest.NewRequest(http.MethodPost, "/users/remove-profile-image", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.RemoveProfileImage(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *RemoveProfileImageHandlerTestSuite) TestRemoveProfileImage_ServiceError() {
	suite.mockUserSvc.On("RemoveProfileImage", mock.Anything, "user-1").Return(errors.New("service error"))

	req := httptest.NewRequest(http.MethodPost, "/users/remove-profile-image", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.RemoveProfileImage(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestRemoveProfileImageHandler(t *testing.T) {
	suite.Run(t, new(RemoveProfileImageHandlerTestSuite))
}
