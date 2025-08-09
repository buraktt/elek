package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type BadgeServiceTestSuite struct {
	suite.Suite
	badgeService  BadgeServiceInterface
	mockData      *datamocks.MockData
	mockBadgeRepo *datamocks.MockBadgeRepository
	mockFeedSvc   *MockFeedService
	mockService   *MockService
	mockCache     *MockCacheService
}

func (suite *BadgeServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockBadgeRepo = new(datamocks.MockBadgeRepository)
	suite.mockFeedSvc = new(MockFeedService)
	suite.mockCache = new(MockCacheService)

	suite.mockData.On("Badge").Return(suite.mockBadgeRepo)

	suite.badgeService = NewBadgeService(suite.mockData)

	// Mock the service container
	suite.mockService = new(MockService)
	suite.mockService.On("Feed").Return(suite.mockFeedSvc)
	suite.mockService.On("Cache").Return(suite.mockCache)

	// Set the mocked service container on the badge service
	suite.badgeService.SetSvc(suite.mockService)
}

func (suite *BadgeServiceTestSuite) TestCreate_Success() {
	suite.mockBadgeRepo.On("Create", mock.AnythingOfType("*model.Badge")).Return(nil)
	suite.mockFeedSvc.On("Create", mock.AnythingOfType("model.FeedItemDB")).Return(nil)

	badge, err := suite.badgeService.Create("user-123", "test-badge", nil)

	assert.NoError(suite.T(), err)
	assert.NotNil(suite.T(), badge)
	assert.Equal(suite.T(), "user-123", badge.User)
	assert.Equal(suite.T(), "test-badge", badge.Badge)

	// Allow some time for the goroutine to run
	time.Sleep(10 * time.Millisecond)

	suite.mockBadgeRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func (suite *BadgeServiceTestSuite) TestCreate_RepoError() {
	suite.mockBadgeRepo.On("Create", mock.AnythingOfType("*model.Badge")).Return(errors.New("repo error"))

	badge, err := suite.badgeService.Create("user-123", "test-badge", nil)

	assert.Error(suite.T(), err)
	assert.Nil(suite.T(), badge)
	assert.Equal(suite.T(), "repo error", err.Error())
	suite.mockBadgeRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertNotCalled(suite.T(), "Create")
}

func (suite *BadgeServiceTestSuite) TestGetByUser_Success_CacheMiss() {
	expectedBadges := []*model.Badge{
		{ID: "badge-1", User: "user-123", Badge: "badge1"},
		{ID: "badge-2", User: "user-123", Badge: "badge2"},
	}
	suite.mockCache.On("Get", mock.Anything, "user:user-123:badges").Return("", errors.New("cache miss"))
	suite.mockBadgeRepo.On("GetByUser", "user-123").Return(expectedBadges, nil)
	suite.mockCache.On("Set", context.Background(), "user:user-123:badges", mock.Anything, time.Hour*24).Return(nil)

	badges, err := suite.badgeService.GetByUser("user-123")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBadges, badges)
	suite.mockBadgeRepo.AssertExpectations(suite.T())
}

func (suite *BadgeServiceTestSuite) TestGetByUser_Success_CacheHit() {
	expectedBadges := []*model.Badge{
		{ID: "badge-1", User: "user-123", Badge: "badge1"},
		{ID: "badge-2", User: "user-123", Badge: "badge2"},
	}
	cachedBadges, _ := json.Marshal(expectedBadges)
	suite.mockCache.On("Get", mock.Anything, "user:user-123:badges").Return(string(cachedBadges), nil)

	badges, err := suite.badgeService.GetByUser("user-123")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBadges, badges)
	suite.mockBadgeRepo.AssertNotCalled(suite.T(), "GetByUser", "user-123")
}

func (suite *BadgeServiceTestSuite) TestGetByUser_Error() {
	suite.mockCache.On("Get", mock.Anything, "user:user-123:badges").Return("", errors.New("cache miss"))
	suite.mockBadgeRepo.On("GetByUser", "user-123").Return(nil, errors.New("db error"))

	badges, err := suite.badgeService.GetByUser("user-123")

	assert.Error(suite.T(), err)
	assert.Nil(suite.T(), badges)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockBadgeRepo.AssertExpectations(suite.T())
}

func (suite *BadgeServiceTestSuite) TestHasBadge_True() {
	expectedBadges := []*model.Badge{
		{ID: "badge-1", User: "user-123", Badge: "badge1"},
	}
	cachedData, _ := json.Marshal(expectedBadges)
	suite.mockCache.On("Get", mock.Anything, "user:user-123:badges").Return(string(cachedData), nil)

	has, err := suite.badgeService.HasBadge("user-123", "badge1")
	assert.NoError(suite.T(), err)
	assert.True(suite.T(), has)
}

func (suite *BadgeServiceTestSuite) TestHasBadge_False() {
	expectedBadges := []*model.Badge{
		{ID: "badge-1", User: "user-123", Badge: "badge1"},
	}
	cachedData, _ := json.Marshal(expectedBadges)
	suite.mockCache.On("Get", mock.Anything, "user:user-123:badges").Return(string(cachedData), nil)

	has, err := suite.badgeService.HasBadge("user-123", "badge2")
	assert.NoError(suite.T(), err)
	assert.False(suite.T(), has)
}

func TestBadgeService(t *testing.T) {
	suite.Run(t, new(BadgeServiceTestSuite))
}
