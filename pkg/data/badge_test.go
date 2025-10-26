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

type BadgeRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *BadgeRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	badgeRepositoryInstance = nil
	badgeRepositoryOnce = sync.Once{}
}

func TestBadgeRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(BadgeRepositoryTestSuite))
}

func (suite *BadgeRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateSuccessResponse())
		badge := &model.Badge{
			User:  "user-123",
			Badge: "test-badge",
		}

		err := repo.Create(context.Background(), badge)

		assert.NoError(suite.T(), err)
		assert.NotEmpty(suite.T(), badge.ID)
	})
}

func (suite *BadgeRepositoryTestSuite) TestGetByUser() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		badge1 := model.Badge{ID: "1", User: "user-123", Badge: "badge1"}
		badge2 := model.Badge{ID: "2", User: "user-123", Badge: "badge2"}

		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: badge1.ID},
			{Key: model.USER_FIELD_NAME, Value: badge1.User},
			{Key: "badge", Value: badge1.Badge},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: model.ID_FIELD_NAME, Value: badge2.ID},
			{Key: model.USER_FIELD_NAME, Value: badge2.User},
			{Key: "badge", Value: badge2.Badge},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		badges, err := repo.GetByUser(context.Background(), "user-123")

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), badges, 2)
		assert.Equal(suite.T(), "badge1", badges[0].Badge)
		assert.Equal(suite.T(), "badge2", badges[1].Badge)
	})
}
