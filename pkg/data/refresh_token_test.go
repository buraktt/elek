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

type RefreshTokenRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *RefreshTokenRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	refreshTokenRepositoryInstance = nil
	refreshTokenRepositoryOnce = sync.Once{}
}

func TestRefreshTokenRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(RefreshTokenRepositoryTestSuite))
}

func (suite *RefreshTokenRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation and InsertOne response
		mt.AddMockResponses(
			mtest.CreateSuccessResponse(), // CreateMany response 1
			mtest.CreateSuccessResponse(), // CreateMany response 2
			mtest.CreateSuccessResponse(), // CreateMany response 3
			mtest.CreateSuccessResponse(), // InsertOne response
		)
		repo := NewRefreshTokenRepository(*mt.DB)
		token := &model.RefreshToken{
			UserID:    "user-123",
			UserAgent: "Mozilla/5.0",
		}

		err := repo.Create(context.Background(), token)

		assert.NoError(suite.T(), err)
		assert.NotEmpty(suite.T(), token.ID)
	})
}

func (suite *RefreshTokenRepositoryTestSuite) TestFindByID() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		refreshTokenRepositoryInstance = nil
		refreshTokenRepositoryOnce = sync.Once{}
		// Mock index creation
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewRefreshTokenRepository(*mt.DB)

		token := model.RefreshToken{
			ID:        "1",
			UserID:    "user-123",
			UserAgent: "Mozilla/5.0",
		}

		// Mock FindOne response
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: token.ID},
			{Key: "user", Value: token.UserID},
			{Key: "userAgent", Value: token.UserAgent},
		}))

		result, err := repo.FindByID(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "user-123", result.UserID)
	})

	suite.mt.Run("not found", func(mt *mtest.T) {
		// Reset singleton for this subtest
		refreshTokenRepositoryInstance = nil
		refreshTokenRepositoryOnce = sync.Once{}
		// Mock index creation
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewRefreshTokenRepository(*mt.DB)

		// Mock FindOne response for not found
		mt.AddMockResponses(mtest.CreateCursorResponse(0, "foo.bar", mtest.FirstBatch))

		result, err := repo.FindByID(context.Background(), "nonexistent")

		assert.NoError(suite.T(), err)
		assert.Nil(suite.T(), result)
	})
}
