package service

import (
	"context"
	"elek/api/pkg/model"
	"time"

	"github.com/stretchr/testify/mock"
)

type MockUserService struct {
	mock.Mock
}

func (m *MockUserService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}
func (m *MockUserService) Register(email string) (string, error) {
	args := m.Called(email)
	return args.String(0), args.Error(1)
}
func (m *MockUserService) LoginWithEmail(email, password string, userAgent string) (string, string, error) {
	args := m.Called(email, password, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}
func (m *MockUserService) RefreshAccessToken(refreshToken string) (string, error) {
	args := m.Called(refreshToken)
	return args.String(0), args.Error(1)
}
func (m *MockUserService) GetMe(id string) (*model.User, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserService) UpdateCategories(userId string, categories []string) (model.MeResponse, error) {
	args := m.Called(userId, categories)
	return args.Get(0).(model.MeResponse), args.Error(1)
}
func (m *MockUserService) UpdateInfo(userId, name string, birthdate time.Time) (model.MeResponse, error) {
	args := m.Called(userId, name, birthdate)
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
func (m *MockUserService) UploadImage(userId string) (string, string, error) {
	args := m.Called(userId)
	return args.String(0), args.String(1), args.Error(2)
}
func (m *MockUserService) FinalizeUploadImage(userId, imageId string) (string, bool, error) {
	args := m.Called(userId, imageId)
	return args.String(0), args.Bool(1), args.Error(2)
}
func (m *MockUserService) RemoveProfileImage(userId string) error {
	args := m.Called(userId)
	return args.Error(0)
}
func (m *MockUserService) GetUser(id string, currentUserId string) (*model.UserResponse, error) {
	args := m.Called(id, currentUserId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.UserResponse), args.Error(1)
}
func (m *MockUserService) GetSimilarUsers(userId string, limit uint64) ([]*model.UserResponse, error) {
	args := m.Called(userId, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}

func (m *MockUserService) GetQuestionFiltersByUser(userID string) ([]string, []string, error) {
	args := m.Called(userID)
	return args.Get(0).([]string), args.Get(1).([]string), args.Error(2)
}
func (m *MockUserService) GetCategoriesByUser(userID string) ([]string, error) {
	args := m.Called(userID)
	return args.Get(0).([]string), args.Error(1)
}
