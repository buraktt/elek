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

type IdentityRepositoryTestSuite struct {
	suite.Suite
	mt *mtest.T
}

func (suite *IdentityRepositoryTestSuite) SetupTest() {
	suite.mt = SetupWithDB(suite.T())
	// Reset the singleton instance for each test
	identityRepositoryInstance = nil
	identityRepositoryOnce = sync.Once{}
}

func TestIdentityRepositoryTestSuite(t *testing.T) {
	suite.Run(t, new(IdentityRepositoryTestSuite))
}

func (suite *IdentityRepositoryTestSuite) TestCreate() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse(), mtest.CreateSuccessResponse()) // Index creation + insert
		repo := NewIdentityRepository(*mt.DB)
		identity := &model.Identity{
			Provider: model.Email,
			Identity: "test@example.com",
			User:     "user-123",
			Password: "hashed-password",
		}

		err := repo.Create(context.Background(), identity)

		assert.NoError(suite.T(), err)
		assert.NotEmpty(suite.T(), identity.ID)
	})
}

func (suite *IdentityRepositoryTestSuite) TestFindByIdentity() {
	suite.mt.Run("success", func(mt *mtest.T) {
		mt.AddMockResponses(mtest.CreateSuccessResponse()) // Index creation
		repo := NewIdentityRepository(*mt.DB)
		identity := model.Identity{
			ID:       "1",
			Provider: model.Email,
			Identity: "test@example.com",
			User:     "user-123",
			Password: "hashed-password",
		}

		mt.AddMockResponses(mtest.CreateCursorResponse(1, "foo.bar", mtest.FirstBatch, bson.D{
			{Key: "_id", Value: identity.ID},
			{Key: "provider", Value: identity.Provider},
			{Key: "identity", Value: identity.Identity},
			{Key: "user", Value: identity.User},
			{Key: "password", Value: identity.Password},
		}))

		result, err := repo.FindByIdentity(context.Background(), "test@example.com")

		assert.NoError(suite.T(), err)
		assert.Equal(suite.T(), "user-123", result.User)
	})
}
