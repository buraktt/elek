package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockDeviceTokenService struct {
	mock.Mock
}

func (m *MockDeviceTokenService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockDeviceTokenService) Register(ctx context.Context, user, device, token, platform string) error {
	args := m.Called(ctx, user, device, token, platform)
	return args.Error(0)
}

func (m *MockDeviceTokenService) GetUserTokens(ctx context.Context, user string) ([]*model.DeviceToken, error) {
	args := m.Called(ctx, user)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.DeviceToken), args.Error(1)
}

func (m *MockDeviceTokenService) UnregisterDevice(ctx context.Context, user, device string) error {
	args := m.Called(ctx, user, device)
	return args.Error(0)
}

func (m *MockDeviceTokenService) DeleteUserTokens(ctx context.Context, user string) error {
	args := m.Called(ctx, user)
	return args.Error(0)
}
