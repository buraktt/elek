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

type UserRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *UserRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	userRepositoryInstance = nil
	userRepositoryOnce = sync.Once{}
}

func TestUserRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(UserRepositoryTestSuite))
}

func (suite *UserRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewUserRepository(*mt.DB)
		user := &model.User{
			Name:     "Test User",
			IsActive: true,
		}

		id, err := repo.Create(context.Background(), user)

		assert.NoError(suite.T(), err)
		assert.NotEmpty(suite.T(), id)
		assert.Equal(suite.T(), id, user.ID)
	})
}

func (suite *UserRepositoryTestSuite) TestFindByID() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		userRepositoryInstance = nil
		userRepositoryOnce = sync.Once{}
		repo := NewUserRepository(*mt.DB)
		user := model.User{
			ID:       "1",
			Name:     "Test User",
			IsActive: true,
		}

		// Mock FindOne response
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: user.ID},
			{Key: USER_FIELD_NAME, Value: user.Name},
			{Key: USER_FIELD_IS_ACTIVE, Value: user.IsActive},
		}))

		result, err := repo.FindByID(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "Test User", result.Name)
	})

	suite.mt.Run("not found", func(mt *mtest.T) {
		// Reset singleton for this subtest
		userRepositoryInstance = nil
		userRepositoryOnce = sync.Once{}
		repo := NewUserRepository(*mt.DB)

		// Mock FindOne response for not found
		mt.AddMockResponses(mtest.CreateCursorResponse(0, "foo.bar", mtest.FirstBatch))

		result, err := repo.FindByID(context.Background(), "nonexistent")

		assert.NoError(suite.T(), err)
		assert.Nil(suite.T(), result)
	})
}

func (suite *UserRepositoryTestSuite) TestIncrementLikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		userRepositoryInstance = nil
		userRepositoryOnce = sync.Once{}
		repo := NewUserRepository(*mt.DB)
		user := model.User{
			ID:    "1",
			Likes: 5,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: model.ID_FIELD_NAME, Value: user.ID},
					{Key: USER_LIKES_FIELD_NAME, Value: 6},
				}},
			},
		)

		result, err := repo.IncrementLikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 6, result.Likes)
	})
}

func (suite *UserRepositoryTestSuite) TestDecrementLikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		userRepositoryInstance = nil
		userRepositoryOnce = sync.Once{}
		repo := NewUserRepository(*mt.DB)
		user := model.User{
			ID:    "1",
			Likes: 5,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: model.ID_FIELD_NAME, Value: user.ID},
					{Key: USER_LIKES_FIELD_NAME, Value: 4},
				}},
			},
		)

		result, err := repo.DecrementLikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 4, result.Likes)
	})
}

func (suite *UserRepositoryTestSuite) TestIncrementDislikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		userRepositoryInstance = nil
		userRepositoryOnce = sync.Once{}
		repo := NewUserRepository(*mt.DB)
		user := model.User{
			ID:       "1",
			Dislikes: 3,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: model.ID_FIELD_NAME, Value: user.ID},
					{Key: USER_FIELD_DISLIKES, Value: 4},
				}},
			},
		)

		result, err := repo.IncrementDislikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 4, result.Dislikes)
	})
}

func (suite *UserRepositoryTestSuite) TestDecrementDislikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		userRepositoryInstance = nil
		userRepositoryOnce = sync.Once{}
		repo := NewUserRepository(*mt.DB)
		user := model.User{
			ID:       "1",
			Dislikes: 3,
		}

		// Mock InsertOne and FindOneAndUpdate responses
		mt.AddMockResponses(
			mtest.CreateSuccessResponse(), // for Create
			bson.D{ // for FindOneAndUpdate
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: model.ID_FIELD_NAME, Value: user.ID},
					{Key: USER_FIELD_DISLIKES, Value: 2},
				}},
			},
		)

		// Insert the user
		_, err := repo.Create(context.Background(), &user)
		assert.NoError(suite.T(), err)

		result, err := repo.DecrementDislikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 2, result.Dislikes)
	})
}

func (suite *UserRepositoryTestSuite) TestDelete() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewUserRepository(*mt.DB)

		err := repo.Delete(context.Background(), "user-123")

		assert.NoError(suite.T(), err)
	})
}
