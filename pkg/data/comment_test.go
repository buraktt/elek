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

type CommentRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *CommentRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	commentRepositoryInstance = nil
	commentRepositoryOnce = sync.Once{}
}

func TestCommentRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(CommentRepositoryTestSuite))
}

func (suite *CommentRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewCommentRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		err := repo.Create(context.Background(), &model.Comment{})
		assert.NoError(suite.T(), err)
	})
}

func (suite *CommentRepositoryTestSuite) TestIncrementCommentCount() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewCommentRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse(bson.D{{Key: "n", Value: 1}}...))
		err := repo.IncrementCommentCount(context.Background(), model.UserType, "user-1")
		assert.NoError(suite.T(), err)
	})
}

func (suite *CommentRepositoryTestSuite) TestList() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewCommentRepository(*mt.DB)
		c1 := model.Comment{ID: "comment-1", Text: "Hello"}
		c2 := model.Comment{ID: "comment-2", Text: "World"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: c1.ID},
			{Key: "text", Value: c1.Text},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: c2.ID},
			{Key: "text", Value: c2.Text},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		comments, err := repo.List(context.Background(), "user-1", model.UserType, "parent-1", "", 10)
		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), comments, 2)
	})
}

func (suite *CommentRepositoryTestSuite) TestReactionCounts() {
	mockComment := bson.D{
		{Key: "ok", Value: 1},
		{Key: "value", Value: bson.D{
			{Key: "_id", Value: "comment-1"},
			{Key: "text", Value: "a comment"},
		}},
	}

	suite.mt.Run("increment likes", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewCommentRepository(*mt.DB)
		mt.AddMockResponses(mockComment)
		_, err := repo.IncrementLikes(context.Background(), "comment-1")
		assert.NoError(suite.T(), err)
	})

	suite.mt.Run("increment dislikes", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		commentRepositoryInstance = nil
		commentRepositoryOnce = sync.Once{}
		repo := NewCommentRepository(*mt.DB)
		mt.AddMockResponses(mockComment)
		_, err := repo.IncrementDislikes(context.Background(), "comment-1")
		assert.NoError(suite.T(), err)
	})

	suite.mt.Run("decrement likes", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		commentRepositoryInstance = nil
		commentRepositoryOnce = sync.Once{}
		repo := NewCommentRepository(*mt.DB)
		mt.AddMockResponses(mockComment)
		_, err := repo.DecrementLikes(context.Background(), "comment-1")
		assert.NoError(suite.T(), err)
	})

	suite.mt.Run("decrement dislikes", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		commentRepositoryInstance = nil
		commentRepositoryOnce = sync.Once{}
		repo := NewCommentRepository(*mt.DB)
		mt.AddMockResponses(mockComment)
		_, err := repo.DecrementDislikes(context.Background(), "comment-1")
		assert.NoError(suite.T(), err)
	})
}
