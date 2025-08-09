package data

import (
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

		err := repo.Create(badge)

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
			{Key: "_id", Value: badge1.ID},
			{Key: "user", Value: badge1.User},
			{Key: "badge", Value: badge1.Badge},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: badge2.ID},
			{Key: "user", Value: badge2.User},
			{Key: "badge", Value: badge2.Badge},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		badges, err := repo.GetByUser("user-123")

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), badges, 2)
		assert.Equal(suite.T(), "badge1", badges[0].Badge)
		assert.Equal(suite.T(), "badge2", badges[1].Badge)
	})
}

func (suite *BadgeRepositoryTestSuite) TestHasBadges() {
	suite.mt.Run("must have", func(mt *mtest.T) {
		badgeRepositoryInstance = nil
		badgeRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 1}}))
		has, err := repo.HasBadges("user-123", []string{"badge1"}, []string{})
		assert.NoError(suite.T(), err)
		assert.True(suite.T(), has)
	})

	suite.mt.Run("must not have", func(mt *mtest.T) {
		badgeRepositoryInstance = nil
		badgeRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 0}}))
		has, err := repo.HasBadges("user-123", []string{}, []string{"badge1"})
		assert.NoError(suite.T(), err)
		assert.True(suite.T(), has)
	})

	suite.mt.Run("must have and must not have", func(mt *mtest.T) {
		badgeRepositoryInstance = nil
		badgeRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		mt.AddMockResponses(
			mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 1}}),
			mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 0}}),
		)
		has, err := repo.HasBadges("user-123", []string{"badge1"}, []string{"badge2"})
		assert.NoError(suite.T(), err)
		assert.True(suite.T(), has)
	})

	suite.mt.Run("returns false when must have not met", func(mt *mtest.T) {
		badgeRepositoryInstance = nil
		badgeRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 0}}))
		has, err := repo.HasBadges("user-123", []string{"badge1"}, []string{})
		assert.NoError(suite.T(), err)
		assert.False(suite.T(), has)
	})

	suite.mt.Run("returns false when must not have met", func(mt *mtest.T) {
		badgeRepositoryInstance = nil
		badgeRepositoryOnce = sync.Once{}
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse())
		repo := NewBadgeRepository(*mt.DB)
		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{{Key: "n", Value: 1}}))
		has, err := repo.HasBadges("user-123", []string{}, []string{"badge1"})
		assert.NoError(suite.T(), err)
		assert.False(suite.T(), has)
	})
}
