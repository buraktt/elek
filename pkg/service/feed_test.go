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

type MockFollowingService struct {
	mock.Mock
}

func (m *MockFollowingService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockFollowingService) Follow(ctx context.Context, userId, parent string, aType model.FollowingType) error {
	args := m.Called(ctx, userId, parent, aType)
	return args.Error(0)
}

func (m *MockFollowingService) Unfollow(ctx context.Context, userId, parent string) error {
	args := m.Called(ctx, userId, parent)
	return args.Error(0)
}

func (m *MockFollowingService) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FollowedUser), args.Error(1)
}

func (m *MockFollowingService) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FollowedQuestion), args.Error(1)
}

func (m *MockFollowingService) GetFollowedIds(ctx context.Context, userId string) ([]string, error) {
	args := m.Called(ctx, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]string), args.Error(1)
}

type FeedServiceTestSuite struct {
	suite.Suite
	feedService       FeedServiceInterface
	mockData          *datamocks.MockData
	mockFeedRepo      *datamocks.MockFeedRepository
	mockFollowingRepo *datamocks.MockFollowingRepository
	mockFollowingSvc  *MockFollowingService
	mockService       *MockService
}

func (suite *FeedServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockFeedRepo = new(datamocks.MockFeedRepository)
	suite.mockFollowingRepo = new(datamocks.MockFollowingRepository)
	suite.mockFollowingSvc = new(MockFollowingService)
	suite.mockService = new(MockService)

	suite.mockData.On("Feed").Return(suite.mockFeedRepo)
	suite.mockData.On("Following").Return(suite.mockFollowingRepo)

	suite.feedService = NewFeedService(suite.mockData)
	suite.mockService.On("Following").Return(suite.mockFollowingSvc)
	suite.feedService.SetSvc(suite.mockService)
}

func (suite *FeedServiceTestSuite) TestCreate_Success() {
	feedItem := model.FeedItemDB{Type: "vote"}
	suite.mockFeedRepo.On("Create", mock.Anything, feedItem).Return(nil)

	err := suite.feedService.Create(context.Background(), feedItem)

	assert.NoError(suite.T(), err)
	suite.mockFeedRepo.AssertExpectations(suite.T())
}

func (suite *FeedServiceTestSuite) TestList_Success() {
	expectedFeed := []model.FeedItemResponse{
		{Type: "vote"},
		{Type: "comment"},
	}
	suite.mockFollowingSvc.On("GetFollowedIds", mock.Anything, "user-1").Return([]string{}, nil)
	suite.mockFeedRepo.On("List", mock.Anything, "user-1", mock.AnythingOfType("[]string"), "", "", 10).Return(expectedFeed, nil)

	feed, err := suite.feedService.List(context.Background(), "user-1", "", "", 10)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedFeed, feed)
	suite.mockFeedRepo.AssertExpectations(suite.T())
	suite.mockFollowingSvc.AssertExpectations(suite.T())
}

func (suite *FeedServiceTestSuite) TestList_Error() {
	suite.mockFollowingSvc.On("GetFollowedIds", mock.Anything, "user-1").Return([]string{}, nil)
	suite.mockFeedRepo.On("List", mock.Anything, "user-1", mock.AnythingOfType("[]string"), "", "", 10).Return(nil, errors.New("db error"))

	_, err := suite.feedService.List(context.Background(), "user-1", "", "", 10)

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockFeedRepo.AssertExpectations(suite.T())
	suite.mockFollowingSvc.AssertExpectations(suite.T())
}

func TestFeedService(t *testing.T) {
	suite.Run(t, new(FeedServiceTestSuite))
}
