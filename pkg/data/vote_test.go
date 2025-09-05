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

type VoteRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *VoteRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	voteRepositoryInstance = nil
	voteRepositoryOnce = sync.Once{}
}

func TestVoteRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(VoteRepositoryTestSuite))
}

func (suite *VoteRepositoryTestSuite) TestFindByUserAndQuestion() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Reset singleton for this subtest
		voteRepositoryInstance = nil
		voteRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewVoteRepository(*mt.DB)
		vote := model.Vote{
			ID:       "1",
			User:     "user-123",
			Question: "question-123",
			Choice:   "choice-123",
		}

		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: vote.ID},
			{Key: "user", Value: vote.User},
			{Key: "question", Value: vote.Question},
			{Key: "choice", Value: vote.Choice},
		}))

		result, err := repo.FindByUserAndQuestion(context.Background(), "user-123", "question-123")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "choice-123", result.Choice)
	})

	suite.mt.Run("not found", func(mt *mtest.T) {
		// Reset singleton for this subtest
		voteRepositoryInstance = nil
		voteRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewVoteRepository(*mt.DB)

		mt.AddMockResponses(mtest.CreateCursorResponse(0, "foo.bar", mtest.FirstBatch))

		result, err := repo.FindByUserAndQuestion(context.Background(), "user-123", "question-123")

		assert.NoError(suite.T(), err)
		assert.Nil(suite.T(), result)
	})
}

func (suite *VoteRepositoryTestSuite) TestGetDistinctUsers() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewVoteRepository(*mt.DB)

		// Mock distinct response - distinct returns values directly
		mt.AddMockResponses(mtest.CreateSuccessResponse(bson.D{
			{Key: "values", Value: bson.A{"user1", "user2", "user3"}},
			{Key: "ok", Value: 1},
		}...))

		users, err := repo.GetDistinctUsers(context.Background())

		assert.NoError(suite.T(), err)
		assert.Contains(suite.T(), users, "user1")
	})
}

func (suite *VoteRepositoryTestSuite) TestGetAllUserVotes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewVoteRepository(*mt.DB)
		vote1 := model.Vote{ID: "1", User: "user-123", Question: "q1", Choice: "c1"}
		vote2 := model.Vote{ID: "2", User: "user-123", Question: "q2", Choice: "c2"}

		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: vote1.ID},
			{Key: "user", Value: vote1.User},
			{Key: "question", Value: vote1.Question},
			{Key: "choice", Value: vote1.Choice},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: vote2.ID},
			{Key: "user", Value: vote2.User},
			{Key: "question", Value: vote2.Question},
			{Key: "choice", Value: vote2.Choice},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		votes, err := repo.GetAllUserVotes(context.Background(), "user-123")

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), votes, 2)
		assert.Equal(suite.T(), "q1", votes[0].Question)
		assert.Equal(suite.T(), "q2", votes[1].Question)
	})
}
