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

type QuestionRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *QuestionRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	questionRepositoryInstance = nil
	questionRepositoryOnce = sync.Once{}
}

func TestQuestionRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(QuestionRepositoryTestSuite))
}

func (suite *QuestionRepositoryTestSuite) TestGetQuestion() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewQuestionRepository(*mt.DB)
		question := model.Question{
			ID:       "1",
			Text:     "Test question?",
			Category: "test",
			IsActive: true,
		}

		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: question.ID},
			{Key: "text", Value: question.Text},
			{Key: "category", Value: question.Category},
			{Key: "isActive", Value: question.IsActive},
		}))

		result, err := repo.GetQuestion(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "Test question?", result.Text)
	})
}

func (suite *QuestionRepositoryTestSuite) TestIncrementLikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewQuestionRepository(*mt.DB)
		question := model.Question{
			ID:    "1",
			Likes: 5,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: "_id", Value: question.ID},
					{Key: "likes", Value: 1},
				}},
			},
		)

		result, err := repo.IncrementLikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 1, result.Likes)
	})
}

func (suite *QuestionRepositoryTestSuite) TestDecrementLikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewQuestionRepository(*mt.DB)
		question := model.Question{
			ID:    "1",
			Likes: 5,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: "_id", Value: question.ID},
					{Key: "likes", Value: 4},
				}},
			},
		)

		result, err := repo.DecrementLikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 4, result.Likes)
	})
}

func (suite *QuestionRepositoryTestSuite) TestIncrementDislikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewQuestionRepository(*mt.DB)
		question := model.Question{
			ID:       "1",
			Dislikes: 3,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: "_id", Value: question.ID},
					{Key: "dislikes", Value: 4},
				}},
			},
		)

		result, err := repo.IncrementDislikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 4, result.Dislikes)
	})
}

func (suite *QuestionRepositoryTestSuite) TestDecrementDislikes() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock index creation for the repository initialization
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewQuestionRepository(*mt.DB)
		question := model.Question{
			ID:       "1",
			Dislikes: 3,
		}

		// Mock FindOneAndUpdate response
		mt.AddMockResponses(
			bson.D{
				{Key: "ok", Value: 1},
				{Key: "value", Value: bson.D{
					{Key: "_id", Value: question.ID},
					{Key: "dislikes", Value: 2},
				}},
			},
		)

		result, err := repo.DecrementDislikes(context.Background(), "1")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), 2, result.Dislikes)
	})
}
