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

type FeedRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *FeedRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	feedRepositoryInstance = nil
	feedRepositoryOnce = sync.Once{}
}

func TestFeedRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(FeedRepositoryTestSuite))
}

func (suite *FeedRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewFeedRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		err := repo.Create(context.Background(), model.FeedItemDB{})
		assert.NoError(suite.T(), err)
	})
}

func (suite *FeedRepositoryTestSuite) TestList() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		repo := NewFeedRepository(*mt.DB)
		item1 := model.FeedItemResponse{ID: "item-1"}
		item2 := model.FeedItemResponse{ID: "item-2"}
		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: item1.ID},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: item2.ID},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		items, err := repo.List(context.Background(), "user-1", []string{"user-1"}, "", "", 10)
		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), items, 2)
	})
}
