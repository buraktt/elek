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

type DeviceTokenRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *DeviceTokenRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	deviceTokenRepositoryInstance = nil
	deviceTokenRepositoryOnce = sync.Once{}
}

func TestDeviceTokenRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(DeviceTokenRepositoryTestSuite))
}

func (suite *DeviceTokenRepositoryTestSuite) TestUpsert() {
	suite.mt.Run("success", func(mt *mtest.T) {
		// Mock responses for index operations and upsert
		mt.AddMockResponses(
			mtest.CreateSuccessResponse(), // Drop old index
			mtest.CreateSuccessResponse(), // Create new index
			mtest.CreateSuccessResponse(), // Upsert operation
		)
		repo := NewDeviceTokenRepository(*mt.DB)

		err := repo.Upsert(context.Background(), "user-123", "device-123", "token-123", "ios")

		assert.NoError(suite.T(), err)
	})
}

func (suite *DeviceTokenRepositoryTestSuite) TestFindByUser() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse()) // Index operations
		repo := NewDeviceTokenRepository(*mt.DB)
		deviceToken1 := model.DeviceToken{ID: "1", User: "user-123", Device: "device1", Token: "token1", Platform: "ios"}
		deviceToken2 := model.DeviceToken{ID: "2", User: "user-123", Device: "device2", Token: "token2", Platform: "android"}

		first := mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: deviceToken1.ID},
			{Key: "user", Value: deviceToken1.User},
			{Key: "device", Value: deviceToken1.Device},
			{Key: "token", Value: deviceToken1.Token},
			{Key: "platform", Value: deviceToken1.Platform},
		})
		second := mtest.CreateCursorResponse(1, "foo.bar", mtest.NextBatch, bson.D{
			{Key: "_id", Value: deviceToken2.ID},
			{Key: "user", Value: deviceToken2.User},
			{Key: "device", Value: deviceToken2.Device},
			{Key: "token", Value: deviceToken2.Token},
			{Key: "platform", Value: deviceToken2.Platform},
		})
		killCursors := mtest.CreateCursorResponse(0, "foo.bar", mtest.NextBatch)
		mt.AddMockResponses(first, second, killCursors)

		deviceTokens, err := repo.FindByUser(context.Background(), "user-123")

		assert.NoError(suite.T(), err)
		assert.Len(suite.T(), deviceTokens, 2)
		assert.Equal(suite.T(), "device1", deviceTokens[0].Device)
		assert.Equal(suite.T(), "device2", deviceTokens[1].Device)
	})
}

func (suite *DeviceTokenRepositoryTestSuite) TestFindByUserAndDevice() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse()) // Index operations
		repo := NewDeviceTokenRepository(*mt.DB)
		deviceToken := model.DeviceToken{ID: "1", User: "user-123", Device: "device-123", Token: "token-123", Platform: "ios"}

		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: deviceToken.ID},
			{Key: "user", Value: deviceToken.User},
			{Key: "device", Value: deviceToken.Device},
			{Key: "token", Value: deviceToken.Token},
			{Key: "platform", Value: deviceToken.Platform},
		}))

		result, err := repo.FindByUserAndDevice(context.Background(), "user-123", "device-123")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "token-123", result.Token)
	})
}

func (suite *DeviceTokenRepositoryTestSuite) TestDeleteByUserAndDevice() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse()) // Index operations + delete
		repo := NewDeviceTokenRepository(*mt.DB)

		err := repo.DeleteByUserAndDevice(context.Background(), "user-123", "device-123")

		assert.NoError(suite.T(), err)
	})
}

func (suite *DeviceTokenRepositoryTestSuite) TestDeleteByUser() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse()) // Index operations + delete
		repo := NewDeviceTokenRepository(*mt.DB)

		err := repo.DeleteByUser(context.Background(), "user-123")

		assert.NoError(suite.T(), err)
	})
}
