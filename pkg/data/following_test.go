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

type FollowingRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *FollowingRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	followingRepositoryInstance = nil
	followingRepositoryOnce = sync.Once{}
}

func TestFollowingRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(FollowingRepositoryTestSuite))
}

func (suite *FollowingRepositoryTestSuite) TestFollow() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewFollowingRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		err := repo.Follow(context.Background(), &model.Following{})
		assert.NoError(suite.T(), err)
	})
}

func (suite *FollowingRepositoryTestSuite) TestUnfollow() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewFollowingRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse(bson.D{{Key: "n", Value: 1}}...))
		err := repo.Unfollow(context.Background(), "user-1", "user-2")
		assert.NoError(suite.T(), err)
	})
}

func (suite *FollowingRepositoryTestSuite) TestGetFollowedUsers() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewFollowingRepository(*mt.DB)
		u1 := model.FollowedUser{UserId: "user-2", Name: "User Two"}
		u2 := model.FollowedUser{UserId: "user-3", Name: "User Three"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "userId", Value: u1.UserId},
			{Key: "name", Value: u1.Name},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "userId", Value: u2.UserId},
			{Key: "name", Value: u2.Name},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		users, err := repo.GetFollowedUsers(context.Background(), "user-1", "", "", 10)
		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), users, 2)
	})
}

func (suite *FollowingRepositoryTestSuite) TestGetFollowedQuestions() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewFollowingRepository(*mt.DB)
		q1 := model.FollowedQuestion{QuestionId: "q-1", Label: "Question 1"}
		q2 := model.FollowedQuestion{QuestionId: "q-2", Label: "Question 2"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "questionId", Value: q1.QuestionId},
			{Key: "label", Value: q1.Label},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "questionId", Value: q2.QuestionId},
			{Key: "label", Value: q2.Label},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		questions, err := repo.GetFollowedQuestions(context.Background(), "user-1", "", "", 10)
		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), questions, 2)
	})
}
