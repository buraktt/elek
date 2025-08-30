package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockFeedService struct {
	mock.Mock
}

func (m *MockFeedService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockFeedService) List(ctx context.Context, userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FeedItemResponse), args.Error(1)
}

func (m *MockFeedService) Create(ctx context.Context, feedItem model.FeedItemDB) error {
	args := m.Called(ctx, feedItem)
	return args.Error(0)
}
