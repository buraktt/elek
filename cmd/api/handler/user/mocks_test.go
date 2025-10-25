package userhandler

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"time"

	"github.com/stretchr/testify/mock"
)

type MockUserService struct {
	mock.Mock
}

func (m *MockUserService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockUserService) Register(ctx context.Context, email string) (string, error) {
	args := m.Called(ctx, email)
	return args.String(0), args.Error(1)
}

func (m *MockUserService) LoginWithEmail(ctx context.Context, email, password string, userAgent string) (string, string, error) {
	args := m.Called(ctx, email, password, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) LoginWithGoogle(ctx context.Context, idToken string, userAgent string) (string, string, error) {
	args := m.Called(ctx, idToken, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) LoginWithApple(ctx context.Context, idToken, authorizationCode string, userAgent string) (string, string, error) {
	args := m.Called(ctx, idToken, authorizationCode, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) RefreshAccessToken(ctx context.Context, refreshToken string) (string, error) {
	args := m.Called(ctx, refreshToken)
	return args.String(0), args.Error(1)
}

func (m *MockUserService) GetMe(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) GetUserByID(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.MeResponse, error) {
	args := m.Called(ctx, userId, categories, isOnboarding)
	return args.Get(0).(model.MeResponse), args.Error(1)
}

func (m *MockUserService) UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.MeResponse, error) {
	args := m.Called(ctx, userId, name, birthdate)
	return args.Get(0).(model.MeResponse), args.Error(1)
}

func (m *MockUserService) UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool, isOnboarding bool) (model.MeResponse, error) {
	args := m.Called(ctx, userId, chatThreshold, notifyOnPublish, notifyOnFollow, notifyOnReply, isOnboarding)
	return args.Get(0).(model.MeResponse), args.Error(1)
}

func (m *MockUserService) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserService) UploadImage(ctx context.Context, userId string) (string, string, error) {
	args := m.Called(ctx, userId)
	return args.String(0), args.String(1), args.Error(2)
}

func (m *MockUserService) FinalizeUploadImage(ctx context.Context, userId, imageId string) (string, bool, error) {
	args := m.Called(ctx, userId, imageId)
	return args.String(0), args.Bool(1), args.Error(2)
}

func (m *MockUserService) RemoveProfileImage(ctx context.Context, userId string) error {
	args := m.Called(ctx, userId)
	return args.Error(0)
}

func (m *MockUserService) GetUser(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error) {
	args := m.Called(ctx, id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.UserProfile), args.Error(1)
}

func (m *MockUserService) GetSimilarUsers(ctx context.Context, userId string, limit uint64) ([]*model.UserResponse, error) {
	args := m.Called(ctx, userId, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}

func (m *MockUserService) GetQuestionFiltersByUser(ctx context.Context, userID string) ([]string, []string, error) {
	args := m.Called(ctx, userID)
	return args.Get(0).([]string), args.Get(1).([]string), args.Error(2)
}

func (m *MockUserService) DeleteAccount(ctx context.Context, userId string) error {
	args := m.Called(ctx, userId)
	return args.Error(0)
}
