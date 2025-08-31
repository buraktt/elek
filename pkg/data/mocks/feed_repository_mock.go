package mocks

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockFeedRepository struct {
	mock.Mock
}

func (m *MockFeedRepository) List(ctx context.Context, userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FeedItemResponse), args.Error(1)
}

func (m *MockFeedRepository) Create(ctx context.Context, feedItem model.FeedItemDB) error {
	args := m.Called(ctx, feedItem)
	return args.Error(0)
}

func (m *MockFeedRepository) Count(ctx context.Context, userId string, after string) (int64, error) {
	args := m.Called(ctx, userId, after)
	return args.Get(0).(int64), args.Error(1)
}
