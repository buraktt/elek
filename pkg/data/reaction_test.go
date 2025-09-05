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

type ReactionRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *ReactionRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	reactionRepositoryInstance = nil
	reactionRepositoryOnce = sync.Once{}
}

func TestReactionRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(ReactionRepositoryTestSuite))
}

func (suite *ReactionRepositoryTestSuite) TestCreateReaction() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewReactionRepository(*mt.DB)
		reaction := &model.Reaction{
			User:     "user-123",
			Type:     model.ReactionTypeQuestion,
			Parent:   "question-123",
			Reaction: model.ReactionLike,
		}

		// Mock FindOneAndUpdate response for new reaction (no previous document)
		mt.AddMockResponses(mtest.CreateSuccessResponse())

		result, err := repo.CreateReaction(context.Background(), reaction)

		assert.NoError(suite.T(), err)
		assert.Nil(suite.T(), result) // Since it's a new reaction, previous should be nil
	})
}

func (suite *ReactionRepositoryTestSuite) TestDeleteReaction() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewReactionRepository(*mt.DB)

		// Mock DeleteOne response
		mt.AddMockResponses(mtest.CreateSuccessResponse())

		err := repo.DeleteReaction(context.Background(), "reaction-123")

		assert.NoError(suite.T(), err)
	})
}

func (suite *ReactionRepositoryTestSuite) TestGetReaction() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewReactionRepository(*mt.DB)
		reaction := model.Reaction{
			ID:       "1",
			User:     "user-123",
			Type:     model.ReactionTypeQuestion,
			Parent:   "question-123",
			Reaction: model.ReactionLike,
		}

		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: reaction.ID},
			{Key: "user", Value: reaction.User},
			{Key: "type", Value: reaction.Type},
			{Key: "parent", Value: reaction.Parent},
			{Key: "reaction", Value: reaction.Reaction},
		}))

		result, err := repo.GetReaction(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), model.ReactionLike, result.Reaction)
	})
}
