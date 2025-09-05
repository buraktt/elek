package mocks

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockDeviceTokenRepository struct {
	mock.Mock
}

func (m *MockDeviceTokenRepository) Upsert(ctx context.Context, user, device, token, platform string) error {
	args := m.Called(ctx, user, device, token, platform)
	return args.Error(0)
}

func (m *MockDeviceTokenRepository) FindByUser(ctx context.Context, user string) ([]*model.DeviceToken, error) {
	args := m.Called(ctx, user)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.DeviceToken), args.Error(1)
}

func (m *MockDeviceTokenRepository) FindByUserAndDevice(ctx context.Context, user, device string) (*model.DeviceToken, error) {
	args := m.Called(ctx, user, device)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.DeviceToken), args.Error(1)
}

func (m *MockDeviceTokenRepository) DeleteByUserAndDevice(ctx context.Context, user, device string) error {
	args := m.Called(ctx, user, device)
	return args.Error(0)
}

func (m *MockDeviceTokenRepository) DeleteByUser(ctx context.Context, user string) error {
	args := m.Called(ctx, user)
	return args.Error(0)
}
