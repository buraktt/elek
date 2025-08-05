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

type RegisterHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *RegisterHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *RegisterHandlerTestSuite) TestRegister_Success() {
	suite.mockUserSvc.On("Register", "test@example.com").Return("new-user-id", nil)

	reqBody := model.RegisterRequest{Email: "test@example.com"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/register", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.Register(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *RegisterHandlerTestSuite) TestRegister_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/register", nil)
	rr := httptest.NewRecorder()

	suite.handler.Register(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *RegisterHandlerTestSuite) TestRegister_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/register", bytes.NewReader([]byte("invalid json")))
	rr := httptest.NewRecorder()

	suite.handler.Register(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *RegisterHandlerTestSuite) TestRegister_InvalidEmail() {
	suite.mockUserSvc.On("Register", "invalid-email").Return("", model.ErrInvalidEmail)

	reqBody := model.RegisterRequest{Email: "invalid-email"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/register", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.Register(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *RegisterHandlerTestSuite) TestRegister_ServiceError() {
	suite.mockUserSvc.On("Register", "test@example.com").Return("", errors.New("service error"))

	reqBody := model.RegisterRequest{Email: "test@example.com"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/register", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.Register(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestRegisterHandler(t *testing.T) {
	suite.Run(t, new(RegisterHandlerTestSuite))
}
