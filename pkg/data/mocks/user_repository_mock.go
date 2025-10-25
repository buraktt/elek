package mocks

import (
	"context"
	"elek/api/pkg/model"
	"time"

	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/bson"
)

type MockUserRepository struct {
	mock.Mock
}

func (m *MockUserRepository) Create(ctx context.Context, user *model.User) (string, error) {
	args := m.Called(ctx, user)
	return args.String(0), args.Error(1)
}

func (m *MockUserRepository) FindByID(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.User, error) {
	args := m.Called(ctx, userId, categories, isOnboarding)
	return args.Get(0).(model.User), args.Error(1)
}

func (m *MockUserRepository) UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.User, error) {
	args := m.Called(ctx, userId, name, birthdate)
	return args.Get(0).(model.User), args.Error(1)
}

func (m *MockUserRepository) UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool) (model.User, error) {
	args := m.Called(ctx, userId, chatThreshold, notifyOnPublish, notifyOnFollow, notifyOnReply)
	return args.Get(0).(model.User), args.Error(1)
}

func (m *MockUserRepository) FindAndUpdate(ctx context.Context, userId string, updates bson.M) (*model.User, error) {
	args := m.Called(ctx, userId, updates)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) RemoveProfileImage(ctx context.Context, userId string) error {
	args := m.Called(ctx, userId)
	return args.Error(0)
}

func (m *MockUserRepository) GetUserProfile(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error) {
	args := m.Called(ctx, id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.UserProfile), args.Error(1)
}

func (m *MockUserRepository) ListSimilarUsers(ctx context.Context, ids []string, currentUserId string) ([]*model.UserResponse, error) {
	args := m.Called(ctx, ids, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}

func (m *MockUserRepository) Delete(ctx context.Context, id string) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}
