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

type BlockedUserRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *BlockedUserRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	blockedUserRepositoryInstance = nil
	blockedUserRepositoryOnce = sync.Once{}
}

func TestBlockedUserRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(BlockedUserRepositoryTestSuite))
}

func (suite *BlockedUserRepositoryTestSuite) TestBlockUser() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewBlockedUserRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())

		err := repo.BlockUser(context.Background(), "user-1", "user-2")

		assert.NoError(suite.T(), err)
	})
}

func (suite *BlockedUserRepositoryTestSuite) TestRemoveBlock() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewBlockedUserRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse(bson.D{{Key: "n", Value: 1}}...))

		err := repo.RemoveBlock(context.Background(), "user-1", "user-2")

		assert.NoError(suite.T(), err)
	})
}

func (suite *BlockedUserRepositoryTestSuite) TestIsBlocked() {
	suite.mt.Run("is blocked", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewBlockedUserRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 1}}))

		isBlocked, err := repo.IsBlocked(context.Background(), "user-1", "user-2")

		assert.NoError(suite.T(), err)
		assert.True(suite.T(), isBlocked)
	})

	suite.mt.Run("is not blocked", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		// We need to reset the singleton here as well, because the test suite SetupTest is not run between sub-tests
		blockedUserRepositoryInstance = nil
		blockedUserRepositoryOnce = sync.Once{}
		repo := NewBlockedUserRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 0}}))

		isBlocked, err := repo.IsBlocked(context.Background(), "user-1", "user-2")

		assert.NoError(suite.T(), err)
		assert.False(suite.T(), isBlocked)
	})
}

func (suite *BlockedUserRepositoryTestSuite) TestGetBlockedUsers() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewBlockedUserRepository(*mt.DB)
		user1 := model.BlockedUserWithUser{ID: "1", BlockedUserID: "user-2", Name: "User Two"}
		user2 := model.BlockedUserWithUser{ID: "2", BlockedUserID: "user-3", Name: "User Three"}

		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: user1.ID},
			{Key: BLOCKED_USER_FIELD_BLOCKED_ID, Value: user1.BlockedUserID},
			{Key: "name", Value: user1.Name},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: user2.ID},
			{Key: BLOCKED_USER_FIELD_BLOCKED_ID, Value: user2.BlockedUserID},
			{Key: "name", Value: user2.Name},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		blockedUsers, err := repo.GetBlockedUsers(context.Background(), "user-1", "", "", 10)

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), blockedUsers, 2)
		assert.Equal(suite.T(), "User Two", blockedUsers[0].Name)
		assert.Equal(suite.T(), "User Three", blockedUsers[1].Name)
	})
}
