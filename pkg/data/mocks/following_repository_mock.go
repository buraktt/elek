package mocks

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockFollowingRepository struct {
	mock.Mock
}

func (m *MockFollowingRepository) Follow(ctx context.Context, following *model.Following) error {
	args := m.Called(ctx, following)
	return args.Error(0)
}

func (m *MockFollowingRepository) Unfollow(ctx context.Context, user, parent string) error {
	args := m.Called(ctx, user, parent)
	return args.Error(0)
}

func (m *MockFollowingRepository) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FollowedUser), args.Error(1)
}

func (m *MockFollowingRepository) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FollowedQuestion), args.Error(1)
}

func (m *MockFollowingRepository) GetFollowedIds(ctx context.Context, userId string) ([]string, error) {
	args := m.Called(ctx, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]string), args.Error(1)
}
