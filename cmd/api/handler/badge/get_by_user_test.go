package badgehandler

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

// MockBadgeService is a mock type for the BadgeServiceInterface
type MockBadgeService struct {
	mock.Mock
}

func (m *MockBadgeService) GetByUser(ctx context.Context, userId string) ([]*model.UserBadgeResponse, error) {
	args := m.Called(ctx, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserBadgeResponse), args.Error(1)
}

func (m *MockBadgeService) Create(ctx context.Context, user, badge string, meta any, expiresAt *time.Time) (*model.Badge, error) {
	args := m.Called(ctx, user, badge, meta, expiresAt)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Badge), args.Error(1)
}

func (m *MockBadgeService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockBadgeService) HasBadges(ctx context.Context, userID string, mustHave, mustNotHave []string) (bool, error) {
	args := m.Called(ctx, userID, mustHave, mustNotHave)
	return args.Bool(0), args.Error(1)
}

// MockCacheService is a mock type for the CacheServiceInterface
type MockCacheService struct {
	mock.Mock
}

func (m *MockCacheService) Get(ctx context.Context, key string) (string, error) {
	args := m.Called(ctx, key)
	return args.String(0), args.Error(1)
}

func (m *MockCacheService) Set(ctx context.Context, key string, value any, expiration time.Duration) error {
	args := m.Called(ctx, key, value, expiration)
	return args.Error(0)
}

func (m *MockCacheService) Delete(ctx context.Context, key string) error {
	args := m.Called(ctx, key)
	return args.Error(0)
}

// MockService is a mock type for the ServiceInterface
type MockService struct {
	mock.Mock
}

func (m *MockService) Badge() service.BadgeServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BadgeServiceInterface)
}

// Implement other service interfaces as needed, returning nil or other mocks
func (m *MockService) User() service.UserServiceInterface {
	args := m.Called()
	return args.Get(0).(service.UserServiceInterface)
}

func (m *MockService) Category() service.CategoryServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CategoryServiceInterface)
}

func (m *MockService) Following() service.FollowingServiceInterface {
	args := m.Called()
	return args.Get(0).(service.FollowingServiceInterface)
}

func (m *MockService) Question() service.QuestionServiceInterface {
	args := m.Called()
	return args.Get(0).(service.QuestionServiceInterface)
}

func (m *MockService) Vote() service.VoteServiceInterface {
	args := m.Called()
	return args.Get(0).(service.VoteServiceInterface)
}

func (m *MockService) BlockedUser() service.BlockedUserServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BlockedUserServiceInterface)
}

func (m *MockService) Feed() service.FeedServiceInterface {
	args := m.Called()
	return args.Get(0).(service.FeedServiceInterface)
}

func (m *MockService) Comment() service.CommentServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CommentServiceInterface)
}

func (m *MockService) Reaction() service.ReactionServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ReactionServiceInterface)
}

func (m *MockService) Chat() service.ChatServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ChatServiceInterface)
}

func (m *MockService) Identity() service.IdentityServiceInterface {
	args := m.Called()
	return args.Get(0).(service.IdentityServiceInterface)
}

func (m *MockService) Consumer() service.ConsumerServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ConsumerServiceInterface)
}

func (m *MockService) Publisher() service.PublisherServiceInterface {
	args := m.Called()
	return args.Get(0).(service.PublisherServiceInterface)
}

func (m *MockService) Email() service.EmailServiceInterface {
	args := m.Called()
	return args.Get(0).(service.EmailServiceInterface)
}

func (m *MockService) RefreshToken() service.RefreshTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(service.RefreshTokenServiceInterface)
}

func (m *MockService) S3() service.S3ServiceInterface {
	args := m.Called()
	return args.Get(0).(service.S3ServiceInterface)
}

func (m *MockService) Qdrant() service.QdrantServiceInterface {
	args := m.Called()
	return args.Get(0).(service.QdrantServiceInterface)
}

func (m *MockService) Image() service.ImageServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ImageServiceInterface)
}

func (m *MockService) Cache() service.CacheServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CacheServiceInterface)
}

func (m *MockService) DeviceToken() service.DeviceTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(service.DeviceTokenServiceInterface)
}

func (m *MockService) Notification() service.NotificationServiceInterface {
	args := m.Called()
	return args.Get(0).(service.NotificationServiceInterface)
}

type BadgeHandlerTestSuite struct {
	suite.Suite
	handler      BadgeHandlerInterface
	mockService  *MockService
	mockBadgeSvc *MockBadgeService
	mockCacheSvc *MockCacheService
}

func (suite *BadgeHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockBadgeSvc = new(MockBadgeService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Badge").Return(suite.mockBadgeSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *BadgeHandlerTestSuite) TestGetByUser_Success() {
	// Arrange
	expectedBadges := []*model.UserBadgeResponse{
		{Badge: "badge1", Meta: nil, ExpiresAt: nil},
		{Badge: "badge2", Meta: nil, ExpiresAt: nil},
	}
	suite.mockBadgeSvc.On("GetByUser", mock.Anything, "user-123").Return(expectedBadges, nil)

	req := httptest.NewRequest(http.MethodGet, "/badge/user-123", nil)
	req.SetPathValue("userId", "user-123")
	rr := httptest.NewRecorder()

	// Act
	suite.handler.GetByUser(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualBadges []*model.UserBadgeResponse
	err := json.UnmarshalRead(rr.Body, &actualBadges)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedBadges, actualBadges)

	suite.mockBadgeSvc.AssertExpectations(suite.T())
}

func (suite *BadgeHandlerTestSuite) TestGetByUser_ServiceError() {
	// Arrange
	suite.mockBadgeSvc.On("GetByUser", mock.Anything, "user-123").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/badge/user-123", nil)
	req.SetPathValue("userId", "user-123")
	rr := httptest.NewRecorder()

	// Act
	suite.handler.GetByUser(rr, req)

	// Assert
	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)

	var errorResponse map[string]any
	err := json.UnmarshalRead(rr.Body, &errorResponse)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "INTERNAL_SERVER_ERROR", errorResponse["code"])
	assert.Equal(suite.T(), "service error", errorResponse["message"])

	suite.mockBadgeSvc.AssertExpectations(suite.T())
}

func TestBadgeHandler(t *testing.T) {
	suite.Run(t, new(BadgeHandlerTestSuite))
}
