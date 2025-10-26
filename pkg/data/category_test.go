package data

import (
	"context"
	"elek/api/pkg/model"
	"sync"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo/integration/mtest"
)

type CategoryRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *CategoryRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	categoryRepositoryInstance = nil
	categoryRepositoryOnce = sync.Once{}
}

func TestCategoryRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(CategoryRepositoryTestSuite))
}

func (suite *CategoryRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewCategoryRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		category := &model.Category{
			Label:    "Test Category",
			IsActive: true,
		}

		id, err := repo.Create(context.Background(), category)

		assert.NoError(suite.T(), err)
		assert.NotEmpty(suite.T(), id)
	})
}

func (suite *CategoryRepositoryTestSuite) TestListAllActive() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewCategoryRepository(*mt.DB)
		cat1 := model.ListCategory{ID: "1", Label: "Active Category 1"}
		cat2 := model.ListCategory{ID: "2", Label: "Active Category 2"}

		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: cat1.ID},
			{Key: CATEGORY_FIELD_LABEL, Value: cat1.Label},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: cat2.ID},
			{Key: CATEGORY_FIELD_LABEL, Value: cat2.Label},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		categories, err := repo.ListAllActive(context.Background())

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), categories, 2)
		assert.Equal(suite.T(), "Active Category 1", categories[0].Label)
		assert.Equal(suite.T(), "Active Category 2", categories[1].Label)
	})
}
