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

type SimilarHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *SimilarHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *SimilarHandlerTestSuite) TestSimilar_Success() {
	expectedUsers := []*model.UserResponse{{ID: "user-2"}}
	suite.mockUserSvc.On("GetSimilarUsers", "user-1", uint64(10)).Return(expectedUsers, nil)

	req := httptest.NewRequest(http.MethodGet, "/users/similar", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Similar(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualUsers []*model.UserResponse
	err := json.NewDecoder(rr.Body).Decode(&actualUsers)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedUsers, actualUsers)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *SimilarHandlerTestSuite) TestSimilar_InvalidMethod() {
	req := httptest.NewRequest(http.MethodPost, "/users/similar", nil)
	rr := httptest.NewRecorder()

	suite.handler.Similar(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *SimilarHandlerTestSuite) TestSimilar_ServiceError() {
	suite.mockUserSvc.On("GetSimilarUsers", "user-1", uint64(10)).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/users/similar", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Similar(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestSimilarHandler(t *testing.T) {
	suite.Run(t, new(SimilarHandlerTestSuite))
}
