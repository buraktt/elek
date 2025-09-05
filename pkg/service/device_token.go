package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type DeviceTokenServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Register(ctx context.Context, user, device, token, platform string) error
	GetUserTokens(ctx context.Context, user string) ([]*model.DeviceToken, error)
	UnregisterDevice(ctx context.Context, user, device string) error
	DeleteUserTokens(ctx context.Context, user string) error
}

type DeviceTokenService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewDeviceTokenService(data data.DataInterface) DeviceTokenServiceInterface {
	return &DeviceTokenService{
		data: data,
	}
}

func (s *DeviceTokenService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *DeviceTokenService) Register(ctx context.Context, user, device, token, platform string) error {
	return s.data.DeviceToken().Upsert(ctx, user, device, token, platform)
}

func (s *DeviceTokenService) GetUserTokens(ctx context.Context, user string) ([]*model.DeviceToken, error) {
	return s.data.DeviceToken().FindByUser(ctx, user)
}

func (s *DeviceTokenService) UnregisterDevice(ctx context.Context, user, device string) error {
	return s.data.DeviceToken().DeleteByUserAndDevice(ctx, user, device)
}

func (s *DeviceTokenService) DeleteUserTokens(ctx context.Context, user string) error {
	return s.data.DeviceToken().DeleteByUser(ctx, user)
}
