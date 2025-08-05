package categoryhandler

import (
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
)

type ListAllActiveHandlerTestSuite struct {
	suite.Suite
	handler      CategoryHandlerInterface
	mockService  *MockService
	mockCatSvc   *MockCategoryService
	mockCacheSvc    *MockCacheService
}

func (suite *ListAllActiveHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockCatSvc = new(MockCategoryService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Category").Return(suite.mockCatSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *ListAllActiveHandlerTestSuite) TestListAllActive_Success() {
	expectedCategories := []model.ListCategory{
		{ID: "cat-1", Label: "Category 1"},
		{ID: "cat-2", Label: "Category 2"},
	}
	suite.mockCatSvc.On("ListAllActive").Return(expectedCategories, nil)

	req := httptest.NewRequest(http.MethodGet, "/categories", nil)
	rr := httptest.NewRecorder()

	suite.handler.ListAllActive(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualCategories []model.ListCategory
	err := json.NewDecoder(rr.Body).Decode(&actualCategories)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedCategories, actualCategories)

	suite.mockCatSvc.AssertExpectations(suite.T())
}

func (suite *ListAllActiveHandlerTestSuite) TestListAllActive_ServiceError() {
	suite.mockCatSvc.On("ListAllActive").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/categories", nil)
	rr := httptest.NewRecorder()

	suite.handler.ListAllActive(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockCatSvc.AssertExpectations(suite.T())
}

func TestListAllActiveHandler(t *testing.T) {
	suite.Run(t, new(ListAllActiveHandlerTestSuite))
}
