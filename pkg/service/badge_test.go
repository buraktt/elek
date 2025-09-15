package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"fmt"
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
	suite.mockBadgeRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Badge")).Return(nil)
	suite.mockFeedSvc.On("Create", mock.Anything, mock.AnythingOfType("model.FeedItemDB")).Return(nil)
	suite.mockCache.On("Delete", context.Background(), mock.Anything).Return(nil)

	badge, err := suite.badgeService.Create(context.Background(), "user-123", "test-badge", nil, nil)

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
	suite.mockBadgeRepo.On("Create", mock.Anything, mock.AnythingOfType("*model.Badge")).Return(errors.New("repo error"))

	badge, err := suite.badgeService.Create(context.Background(), "user-123", "test-badge", nil, nil)

	assert.Error(suite.T(), err)
	assert.Nil(suite.T(), badge)
	assert.Equal(suite.T(), "repo error", err.Error())
	suite.mockBadgeRepo.AssertExpectations(suite.T())
	suite.mockFeedSvc.AssertNotCalled(suite.T(), "Create")
}

func (suite *BadgeServiceTestSuite) TestGetByUser_Success_CacheMiss() {
	expectedBadges := []*model.UserBadgeResponse{
		{Badge: "badge1", Meta: nil, ExpiresAt: nil},
		{Badge: "badge2", Meta: nil, ExpiresAt: nil},
	}
	suite.mockCache.On("Get", mock.Anything, fmt.Sprintf(model.UserBadgeCacheKey, "user-123")).Return("", errors.New("cache miss"))
	suite.mockBadgeRepo.On("GetByUser", mock.Anything, "user-123").Return(expectedBadges, nil)
	suite.mockCache.On("Set", context.Background(), fmt.Sprintf(model.UserBadgeCacheKey, "user-123"), mock.Anything, time.Hour*24).Return(nil)

	badges, err := suite.badgeService.GetByUser(context.Background(), "user-123")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBadges, badges)
	suite.mockBadgeRepo.AssertExpectations(suite.T())
}

func (suite *BadgeServiceTestSuite) TestGetByUser_Success_CacheHit() {
	expectedBadges := []*model.UserBadgeResponse{
		{Badge: "badge1", Meta: nil, ExpiresAt: nil},
		{Badge: "badge2", Meta: nil, ExpiresAt: nil},
	}
	cachedBadges, _ := json.Marshal(expectedBadges)
	suite.mockCache.On("Get", mock.Anything, fmt.Sprintf(model.UserBadgeCacheKey, "user-123")).Return(string(cachedBadges), nil)

	badges, err := suite.badgeService.GetByUser(context.Background(), "user-123")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBadges, badges)
	suite.mockBadgeRepo.AssertNotCalled(suite.T(), "GetByUser", "user-123")
}

func (suite *BadgeServiceTestSuite) TestGetByUser_Error() {
	suite.mockCache.On("Get", mock.Anything, fmt.Sprintf(model.UserBadgeCacheKey, "user-123")).Return("", errors.New("cache miss"))
	suite.mockBadgeRepo.On("GetByUser", mock.Anything, "user-123").Return(nil, errors.New("db error"))

	badges, err := suite.badgeService.GetByUser(context.Background(), "user-123")

	assert.Error(suite.T(), err)
	assert.Nil(suite.T(), badges)
	assert.Equal(suite.T(), "db error", err.Error())
	suite.mockBadgeRepo.AssertExpectations(suite.T())
}

func (suite *BadgeServiceTestSuite) TestHasBadges() {
	now := time.Now()
	expiredTime := now.Add(-time.Hour)
	futureTime := now.Add(time.Hour)

	mockBadges := []*model.UserBadgeResponse{
		{Badge: "active_badge", Meta: nil, ExpiresAt: nil},
		{Badge: "expired_badge", Meta: nil, ExpiresAt: &expiredTime},
		{Badge: "future_badge", Meta: nil, ExpiresAt: &futureTime},
	}

	// Test cases
	testCases := []struct {
		name          string
		mustHave      []string
		mustNotHave   []string
		expected      bool
		expectedErr   bool
		mockError     error
		initialBadges []*model.UserBadgeResponse
	}{
		{
			name:          "MustHave Met",
			mustHave:      []string{"active_badge"},
			mustNotHave:   []string{},
			expected:      true,
			initialBadges: mockBadges,
		},
		{
			name:          "MustHave Met (future)",
			mustHave:      []string{"future_badge"},
			mustNotHave:   []string{},
			expected:      true,
			initialBadges: mockBadges,
		},
		{
			name:          "MustHave Met (but expired)",
			mustHave:      []string{"expired_badge"},
			mustNotHave:   []string{},
			expected:      false,
			initialBadges: mockBadges,
		},
		{
			name:          "MustHave Not Met",
			mustHave:      []string{"non_existent_badge"},
			mustNotHave:   []string{},
			expected:      false,
			initialBadges: mockBadges,
		},
		{
			name:          "MustNotHave Met",
			mustHave:      []string{},
			mustNotHave:   []string{"active_badge"},
			expected:      false,
			initialBadges: mockBadges,
		},
		{
			name:          "MustNotHave Met (but expired)",
			mustHave:      []string{},
			mustNotHave:   []string{"expired_badge"},
			expected:      true,
			initialBadges: mockBadges,
		},
		{
			name:          "MustNotHave Not Met",
			mustHave:      []string{},
			mustNotHave:   []string{"non_existent_badge"},
			expected:      true,
			initialBadges: mockBadges,
		},
		{
			name:          "Complex - MustHave met, MustNotHave not met",
			mustHave:      []string{"active_badge"},
			mustNotHave:   []string{"non_existent_badge"},
			expected:      true,
			initialBadges: mockBadges,
		},
		{
			name:          "Complex - MustHave met, MustNotHave met",
			mustHave:      []string{"active_badge"},
			mustNotHave:   []string{"future_badge"},
			expected:      false,
			initialBadges: mockBadges,
		},
		{
			name:        "GetByUser returns error",
			expected:    false,
			expectedErr: true,
			mockError:   errors.New("db error"),
		},
		{
			name:          "Empty requirements",
			expected:      true,
			initialBadges: mockBadges,
		},
	}

	for _, tc := range testCases {
		suite.T().Run(tc.name, func(t *testing.T) {
			// Reset mock for each sub-test
			suite.SetupTest()

			// Mock GetByUser
			if tc.mockError != nil {
				suite.mockCache.On("Get", mock.Anything, mock.Anything).Return("", tc.mockError)
				suite.mockBadgeRepo.On("GetByUser", mock.Anything, "user-123").Return(nil, tc.mockError)
			} else {
				cachedBadges, _ := json.Marshal(tc.initialBadges)
				suite.mockCache.On("Get", mock.Anything, mock.Anything).Return(string(cachedBadges), nil)
			}

			has, err := suite.badgeService.HasBadges(context.Background(), "user-123", tc.mustHave, tc.mustNotHave)

			if tc.expectedErr {
				assert.Error(t, err)
			} else {
				assert.NoError(t, err)
			}
			assert.Equal(t, tc.expected, has)
		})
	}
}

func TestBadgeService(t *testing.T) {
	suite.Run(t, new(BadgeServiceTestSuite))
}
