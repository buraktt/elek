package handler

import (
	"testing"

	"elek/api/pkg/service"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

// MockService is a mock for ServiceInterface
type MockService struct {
	mock.Mock
}

func (m *MockService) Badge() service.BadgeServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BadgeServiceInterface)
}

func (m *MockService) Reaction() service.ReactionServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ReactionServiceInterface)
}

func (m *MockService) Vote() service.VoteServiceInterface {
	args := m.Called()
	return args.Get(0).(service.VoteServiceInterface)
}

func (m *MockService) Comment() service.CommentServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CommentServiceInterface)
}

func (m *MockService) BlockedUser() service.BlockedUserServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BlockedUserServiceInterface)
}

func (m *MockService) Chat() service.ChatServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ChatServiceInterface)
}

func (m *MockService) Following() service.FollowingServiceInterface {
	args := m.Called()
	return args.Get(0).(service.FollowingServiceInterface)
}

func (m *MockService) User() service.UserServiceInterface {
	args := m.Called()
	return args.Get(0).(service.UserServiceInterface)
}

func (m *MockService) Category() service.CategoryServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CategoryServiceInterface)
}

func (m *MockService) Question() service.QuestionServiceInterface {
	args := m.Called()
	return args.Get(0).(service.QuestionServiceInterface)
}

func (m *MockService) Feed() service.FeedServiceInterface {
	args := m.Called()
	return args.Get(0).(service.FeedServiceInterface)
}

func (m *MockService) DeviceToken() service.DeviceTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(service.DeviceTokenServiceInterface)
}

func (m *MockService) Notification() service.NotificationServiceInterface {
	args := m.Called()
	return args.Get(0).(service.NotificationServiceInterface)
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

func TestNew(t *testing.T) {
	mockSvc := &MockService{}
	h := New(mockSvc)

	assert.NotNil(t, h)
	assert.IsType(t, &Handler{}, h)
}

func TestHandler_Getters(t *testing.T) {
	mockSvc := &MockService{}
	h := New(mockSvc).(*Handler)

	// Test that getters return non-nil values
	assert.NotNil(t, h.User())
	assert.NotNil(t, h.Category())
	assert.NotNil(t, h.Chat())
	assert.NotNil(t, h.Following())
	assert.NotNil(t, h.Reaction())
	assert.NotNil(t, h.Vote())
	assert.NotNil(t, h.Comment())
	assert.NotNil(t, h.BlockedUser())
	assert.NotNil(t, h.Badge())
	assert.NotNil(t, h.Question())
	assert.NotNil(t, h.Feed())
	assert.NotNil(t, h.Device())
}
