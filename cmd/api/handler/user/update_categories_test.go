package userhandler

import (
	"bytes"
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

type UpdateCategoriesHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *UpdateCategoriesHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *UpdateCategoriesHandlerTestSuite) TestUpdateCategories_Success() {
	expectedResponse := model.MeResponse{ID: "user-1", Categories: []string{"cat-1"}}
	suite.mockUserSvc.On("UpdateCategories", "user-1", []string{"cat-1"}).Return(expectedResponse, nil)

	reqBody := model.UpdateCategoriesRequest{Categories: []string{"cat-1"}}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/categories", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCategories(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualResponse model.MeResponse
	err := json.NewDecoder(rr.Body).Decode(&actualResponse)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedResponse, actualResponse)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UpdateCategoriesHandlerTestSuite) TestUpdateCategories_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/categories", nil)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCategories(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *UpdateCategoriesHandlerTestSuite) TestUpdateCategories_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/categories", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCategories(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *UpdateCategoriesHandlerTestSuite) TestUpdateCategories_ServiceError() {
	suite.mockUserSvc.On("UpdateCategories", "user-1", []string{"cat-1"}).Return(model.MeResponse{}, errors.New("service error"))

	reqBody := model.UpdateCategoriesRequest{Categories: []string{"cat-1"}}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/categories", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCategories(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestUpdateCategoriesHandler(t *testing.T) {
	suite.Run(t, new(UpdateCategoriesHandlerTestSuite))
}
