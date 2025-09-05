package data

import (
	"context"
	"sync"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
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
		mt.Skip("Skipping cursor test due to mtest compatibility issues")
		// TODO: Fix cursor mocking when MongoDB driver mtest package is updated
	})
}

func (suite *DeviceTokenRepositoryTestSuite) TestFindByUserAndDevice() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.Skip("Skipping cursor test due to mtest compatibility issues")
		// TODO: Fix cursor mocking when MongoDB driver mtest package is updated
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
