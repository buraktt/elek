package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"errors"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type BlockedUserServiceTestSuite struct {
	suite.Suite
	blockedUserService  BlockedUserServiceInterface
	mockData            *datamocks.MockData
	mockBlockedUserRepo *datamocks.MockBlockedUserRepository
}

func (suite *BlockedUserServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockBlockedUserRepo = new(datamocks.MockBlockedUserRepository)

	suite.mockData.On("BlockedUser").Return(suite.mockBlockedUserRepo)

	suite.blockedUserService = NewBlockedUserService(suite.mockData)
}

func (suite *BlockedUserServiceTestSuite) TestBlockUser_Success() {
	suite.mockBlockedUserRepo.On("BlockUser", mock.Anything, "user-1", "user-2").Return(nil)

	err := suite.blockedUserService.BlockUser(context.Background(), "user-1", "user-2")

	assert.NoError(suite.T(), err)
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func (suite *BlockedUserServiceTestSuite) TestBlockUser_Error() {
	suite.mockBlockedUserRepo.On("BlockUser", mock.Anything, "user-1", "user-2").Return(errors.New("db error"))

	err := suite.blockedUserService.BlockUser(context.Background(), "user-1", "user-2")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func (suite *BlockedUserServiceTestSuite) TestRemoveBlock_Success() {
	suite.mockBlockedUserRepo.On("RemoveBlock", mock.Anything, "user-1", "user-2").Return(nil)

	err := suite.blockedUserService.RemoveBlock(context.Background(), "user-1", "user-2")

	assert.NoError(suite.T(), err)
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func (suite *BlockedUserServiceTestSuite) TestGetBlockedUsers_Success() {
	expectedBlockedUsers := []model.BlockedUserWithUser{
		{BlockedUserID: "user-2"},
		{BlockedUserID: "user-3"},
	}
	suite.mockBlockedUserRepo.On("GetBlockedUsers", mock.Anything, "user-1", "", "", 10).Return(expectedBlockedUsers, nil)

	users, err := suite.blockedUserService.GetBlockedUsers(context.Background(), "user-1", "", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBlockedUsers, users)
	suite.mockBlockedUserRepo.AssertExpectations(suite.T())
}

func TestBlockedUserService(t *testing.T) {
	suite.Run(t, new(BlockedUserServiceTestSuite))
}
