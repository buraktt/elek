package userhandler

import (
	"bytes"
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
)

type LoginWithEmailHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *LoginWithEmailHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *LoginWithEmailHandlerTestSuite) TestLoginWithEmail_Success() {
	suite.mockUserSvc.On("LoginWithEmail", "test@example.com", "password123", "test-agent").Return("access-token", "refresh-token", nil)

	reqBody := model.LoginWithEmailRequest{Email: "test@example.com", Password: "password123"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/login", bytes.NewReader(body))
	req.Header.Set("User-Agent", "test-agent")
	rr := httptest.NewRecorder()

	suite.handler.LoginWithEmail(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res model.LoginWithEmailResponse
	err := json.NewDecoder(rr.Body).Decode(&res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "access-token", res.AccessToken)
	assert.Equal(suite.T(), "refresh-token", res.RefreshToken)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *LoginWithEmailHandlerTestSuite) TestLoginWithEmail_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/login", nil)
	rr := httptest.NewRecorder()

	suite.handler.LoginWithEmail(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *LoginWithEmailHandlerTestSuite) TestLoginWithEmail_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/login", bytes.NewReader([]byte("invalid json")))
	rr := httptest.NewRecorder()

	suite.handler.LoginWithEmail(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *LoginWithEmailHandlerTestSuite) TestLoginWithEmail_InvalidCredentials() {
	suite.mockUserSvc.On("LoginWithEmail", "test@example.com", "wrong-password", "test-agent").Return("", "", model.ErrInvalidCredentials)

	reqBody := model.LoginWithEmailRequest{Email: "test@example.com", Password: "wrong-password"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/login", bytes.NewReader(body))
	req.Header.Set("User-Agent", "test-agent")
	rr := httptest.NewRecorder()

	suite.handler.LoginWithEmail(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *LoginWithEmailHandlerTestSuite) TestLoginWithEmail_ServiceError() {
	suite.mockUserSvc.On("LoginWithEmail", "test@example.com", "password123", "test-agent").Return("", "", errors.New("service error"))

	reqBody := model.LoginWithEmailRequest{Email: "test@example.com", Password: "password123"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/login", bytes.NewReader(body))
	req.Header.Set("User-Agent", "test-agent")
	rr := httptest.NewRecorder()

	suite.handler.LoginWithEmail(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestLoginWithEmailHandler(t *testing.T) {
	suite.Run(t, new(LoginWithEmailHandlerTestSuite))
}
