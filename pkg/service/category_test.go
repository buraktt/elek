package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"errors"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type CategoryServiceTestSuite struct {
	suite.Suite
	categoryService  CategoryServiceInterface
	mockData         *datamocks.MockData
	mockCategoryRepo *datamocks.MockCategoryRepository
}

func (suite *CategoryServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockCategoryRepo = new(datamocks.MockCategoryRepository)

	suite.mockData.On("Category").Return(suite.mockCategoryRepo)

	suite.categoryService = NewCategoryService(suite.mockData)
}

func (suite *CategoryServiceTestSuite) TestCreate_Success() {
	suite.mockCategoryRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Category")).Return("new-cat-id", nil)

	catID, err := suite.categoryService.Create(context.Background(), "new-cat", "user-1")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "new-cat-id", catID)
	suite.mockCategoryRepo.AssertExpectations(suite.T())
}

func (suite *CategoryServiceTestSuite) TestCreate_Error() {
	suite.mockCategoryRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Category")).Return("", errors.New("db error"))

	catID, err := suite.categoryService.Create(context.Background(), "new-cat", "user-1")

	assert.Error(suite.T(), err)
	assert.Empty(suite.T(), catID)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockCategoryRepo.AssertExpectations(suite.T())
}

func (suite *CategoryServiceTestSuite) TestListAllActive_Success() {
	expectedCategories := []model.ListCategory{
		{ID: "cat-1", Label: "Category 1"},
		{ID: "cat-2", Label: "Category 2"},
	}
	suite.mockCategoryRepo.On("ListAllActive", mock.Anything).Return(expectedCategories, nil)

	cats, err := suite.categoryService.ListAllActive(context.Background())

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedCategories, cats)
	suite.mockCategoryRepo.AssertExpectations(suite.T())
}

func TestCategoryService(t *testing.T) {
	suite.Run(t, new(CategoryServiceTestSuite))
}
