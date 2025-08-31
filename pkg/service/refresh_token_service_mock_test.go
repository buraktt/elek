package service

import (
	"context"

	"github.com/stretchr/testify/mock"
)

type MockRefreshTokenService struct {
	mock.Mock
}

func (m *MockRefreshTokenService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockRefreshTokenService) Create(ctx context.Context, user, userAgent string) (string, error) {
	args := m.Called(ctx, user, userAgent)
	return args.String(0), args.Error(1)
}

func (m *MockRefreshTokenService) Validate(ctx context.Context, token string) (string, error) {
	args := m.Called(ctx, token)
	return args.String(0), args.Error(1)
}
