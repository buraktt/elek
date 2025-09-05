package followinghandler

import (
	"context"
	"elek/api/pkg/service"
	"time"

	"github.com/stretchr/testify/mock"
)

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

func (m *MockCacheService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

// MockService is a mock type for the ServiceInterface
type MockService struct {
	mock.Mock
}

func (m *MockService) Badge() service.BadgeServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BadgeServiceInterface)
}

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
