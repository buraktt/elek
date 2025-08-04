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

func (m *MockUserRepository) Create(user *model.User) (string, error) {
	args := m.Called(user)
	return args.String(0), args.Error(1)
}

func (m *MockUserRepository) FindByID(id string) (*model.User, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}

func (m *MockUserRepository) UpdateCategories(userId string, categories []string) (model.User, error) {
	args := m.Called(userId, categories)
	return args.Get(0).(model.User), args.Error(1)
}

func (m *MockUserRepository) UpdateInfo(userId, name string, birthdate time.Time, orientation model.Orientation) (model.User, error) {
	args := m.Called(userId, name, birthdate, orientation)
	return args.Get(0).(model.User), args.Error(1)
}

func (m *MockUserRepository) FindAndUpdate(userId string, updates bson.M) (*model.User, error) {
	args := m.Called(userId, updates)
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

func (m *MockUserRepository) RemoveProfileImage(userId string) error {
	args := m.Called(userId)
	return args.Error(0)
}

func (m *MockUserRepository) GetUserProfile(id string, currentUserId string) (*model.UserResponse, error) {
	args := m.Called(id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.UserResponse), args.Error(1)
}

func (m *MockUserRepository) ListByIDs(ids []string, currentUserId string) ([]*model.UserResponse, error) {
	args := m.Called(ids, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}

func (m *MockUserRepository) ListSimilarUsers(ids []string, currentUserId string) ([]*model.UserResponse, error) {
	args := m.Called(ids, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}
