package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"errors"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type FollowingServiceTestSuite struct {
	suite.Suite
	followingService  FollowingServiceInterface
	mockData          *datamocks.MockData
	mockFollowingRepo *datamocks.MockFollowingRepository
	mockFeedSvc       *MockFeedService
	mockService       *MockService
}

func (suite *FollowingServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockFollowingRepo = new(datamocks.MockFollowingRepository)
	suite.mockFeedSvc = new(MockFeedService)

	suite.mockData.On("Following").Return(suite.mockFollowingRepo)

	suite.followingService = NewFollowingService(suite.mockData)

	suite.mockService = new(MockService)
	suite.mockService.On("Feed").Return(suite.mockFeedSvc)

	suite.followingService.SetSvc(suite.mockService)
}

func (suite *FollowingServiceTestSuite) TestFollow_Success() {
	suite.mockFollowingRepo.On("Follow", mock.Anything, mock.AnythingOfType("*model.Following")).Return(nil)
	suite.mockFeedSvc.On("Create", mock.Anything, mock.AnythingOfType("model.FeedItemDB")).Return(nil)

	err := suite.followingService.Follow(context.Background(), "user-1", "user-2", model.FollowingTypeUser)

	assert.NoError(suite.T(), err)

	time.Sleep(10 * time.Millisecond)

	suite.mockFollowingRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func (suite *FollowingServiceTestSuite) TestFollow_Error() {
	suite.mockFollowingRepo.On("Follow", mock.Anything, mock.AnythingOfType("*model.Following")).Return(errors.New("db error"))

	err := suite.followingService.Follow(context.Background(), "user-1", "user-2", model.FollowingTypeUser)

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockFollowingRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertNotCalled(suite.T(), "Create")
}

func (suite *FollowingServiceTestSuite) TestUnfollow_Success() {
	suite.mockFollowingRepo.On("Unfollow", mock.Anything, "user-1", "user-2").Return(nil)

	err := suite.followingService.Unfollow(context.Background(), "user-1", "user-2")

	assert.NoError(suite.T(), err)
	suite.mockFollowingRepo.AssertExpectations(suite.T())
}

func (suite *FollowingServiceTestSuite) TestGetFollowedUsers_Success() {
	expectedFollowedUsers := []model.FollowedUser{
		{UserId: "user-2"},
		{UserId: "user-3"},
	}
	suite.mockFollowingRepo.On("GetFollowedUsers", mock.Anything, "user-1", "", "", 10).Return(expectedFollowedUsers, nil)

	users, err := suite.followingService.GetFollowedUsers(context.Background(), "user-1", "", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedFollowedUsers, users)
	suite.mockFollowingRepo.AssertExpectations(suite.T())
}

func (suite *FollowingServiceTestSuite) TestGetFollowedQuestions_Success() {
	expectedFollowedQuestions := []model.FollowedQuestion{
		{QuestionId: "q-1"},
		{QuestionId: "q-2"},
	}
	suite.mockFollowingRepo.On("GetFollowedQuestions", mock.Anything, "user-1", "", "", 10).Return(expectedFollowedQuestions, nil)

	questions, err := suite.followingService.GetFollowedQuestions(context.Background(), "user-1", "", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedFollowedQuestions, questions)
	suite.mockFollowingRepo.AssertExpectations(suite.T())
}

func TestFollowingService(t *testing.T) {
	suite.Run(t, new(FollowingServiceTestSuite))
}
