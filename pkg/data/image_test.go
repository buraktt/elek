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

type ImageRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *ImageRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	imageRepositoryInstance = nil
	imageRepositoryOnce = sync.Once{}
}

func TestImageRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(ImageRepositoryTestSuite))
}

func (suite *ImageRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewImageRepository(*mt.DB)
		image := &model.Image{
			CreatedBy: "user-123",
			Path:      "/path/to/image.jpg",
			IsSafe:    true,
		}

		result, err := repo.Create(context.Background(), image)

		assert.NoError(suite.T(), err)
		assert.NotNil(suite.T(), result)
		assert.NotEmpty(suite.T(), result.ID)
		assert.Equal(suite.T(), "user-123", result.CreatedBy)
	})
}

func (suite *ImageRepositoryTestSuite) TestFindByID() {
	suite.mt.Run("success", func(mt *mtest.T) {
		repo := NewImageRepository(*mt.DB)
		image := model.Image{
			ID:        "1",
			CreatedBy: "user-123",
			Path:      "/path/to/image.jpg",
			IsSafe:    true,
		}

		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: image.ID},
			{Key: "createdBy", Value: image.CreatedBy},
			{Key: "path", Value: image.Path},
			{Key: "isSafe", Value: image.IsSafe},
		}))

		result, err := repo.FindByID(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "/path/to/image.jpg", result.Path)
	})
}
