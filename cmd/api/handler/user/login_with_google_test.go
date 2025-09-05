package userhandler

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"elek/api/pkg/model"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type LoginWithGoogleTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *LoginWithGoogleTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *LoginWithGoogleTestSuite) TestLoginWithGoogle_Success() {
	reqBody := model.LoginWithGoogleRequest{IdToken: "valid-token"}
	body, _ := json.Marshal(reqBody)

	suite.mockUserSvc.On("LoginWithGoogle", mock.Anything, "valid-token", "test-agent").Return("access-token", "refresh-token", nil)

	req := httptest.NewRequest(http.MethodPost, "/user/login/google", bytes.NewReader(body))
	req.Header.Set("User-Agent", "test-agent")
	rr := httptest.NewRecorder()

	suite.handler.LoginWithGoogle(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	assert.Equal(suite.T(), "application/json", rr.Header().Get("Content-Type"))

	var response model.LoginResponse
	err := json.Unmarshal(rr.Body.Bytes(), &response)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "access-token", response.AccessToken)
	assert.Equal(suite.T(), "refresh-token", response.RefreshToken)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *LoginWithGoogleTestSuite) TestLoginWithGoogle_InvalidJSON() {
	req := httptest.NewRequest(http.MethodPost, "/user/login/google", bytes.NewReader([]byte("invalid json")))
	rr := httptest.NewRecorder()

	suite.handler.LoginWithGoogle(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *LoginWithGoogleTestSuite) TestLoginWithGoogle_InvalidCredentials() {
	reqBody := model.LoginWithGoogleRequest{IdToken: "invalid-token"}
	body, _ := json.Marshal(reqBody)

	suite.mockUserSvc.On("LoginWithGoogle", mock.Anything, "invalid-token", "").Return("", "", model.ErrInvalidCredentials)

	req := httptest.NewRequest(http.MethodPost, "/user/login/google", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.LoginWithGoogle(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *LoginWithGoogleTestSuite) TestLoginWithGoogle_ServiceError() {
	reqBody := model.LoginWithGoogleRequest{IdToken: "valid-token"}
	body, _ := json.Marshal(reqBody)

	suite.mockUserSvc.On("LoginWithGoogle", mock.Anything, "valid-token", "").Return("", "", errors.New("service error"))

	req := httptest.NewRequest(http.MethodPost, "/user/login/google", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.LoginWithGoogle(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestLoginWithGoogle(t *testing.T) {
	suite.Run(t, new(LoginWithGoogleTestSuite))
}
