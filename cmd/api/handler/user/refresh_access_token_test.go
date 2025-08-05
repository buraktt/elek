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

type RefreshAccessTokenHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *RefreshAccessTokenHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *RefreshAccessTokenHandlerTestSuite) TestRefreshAccessToken_Success() {
	suite.mockUserSvc.On("RefreshAccessToken", "refresh-token").Return("new-access-token", nil)

	reqBody := model.RefreshAccessTokenRequest{RefreshToken: "refresh-token"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/refresh", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.RefreshAccessToken(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res model.RefreshAccessTokenResponse
	err := json.NewDecoder(rr.Body).Decode(&res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "new-access-token", res.AccessToken)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *RefreshAccessTokenHandlerTestSuite) TestRefreshAccessToken_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/refresh", nil)
	rr := httptest.NewRecorder()

	suite.handler.RefreshAccessToken(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *RefreshAccessTokenHandlerTestSuite) TestRefreshAccessToken_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/refresh", bytes.NewReader([]byte("invalid json")))
	rr := httptest.NewRecorder()

	suite.handler.RefreshAccessToken(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *RefreshAccessTokenHandlerTestSuite) TestRefreshAccessToken_InvalidToken() {
	suite.mockUserSvc.On("RefreshAccessToken", "invalid-token").Return("", errors.New("invalid token"))

	reqBody := model.RefreshAccessTokenRequest{RefreshToken: "invalid-token"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/refresh", bytes.NewReader(body))
	rr := httptest.NewRecorder()

	suite.handler.RefreshAccessToken(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestRefreshAccessTokenHandler(t *testing.T) {
	suite.Run(t, new(RefreshAccessTokenHandlerTestSuite))
}
