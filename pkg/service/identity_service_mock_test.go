package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockIdentityService struct {
	mock.Mock
}

func (m *MockIdentityService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockIdentityService) Create(ctx context.Context, identity, userID, password string) error {
	args := m.Called(ctx, identity, userID, password)
	return args.Error(0)
}

func (m *MockIdentityService) FindByIdentity(ctx context.Context, identity string) (*model.Identity, error) {
	args := m.Called(ctx, identity)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Identity), args.Error(1)
}

func (m *MockIdentityService) Login(ctx context.Context, email, password string) (*model.Identity, error) {
	args := m.Called(ctx, email, password)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Identity), args.Error(1)
}

func (m *MockIdentityService) LoginWithGoogle(ctx context.Context, idToken string) (*model.Identity, error) {
	args := m.Called(ctx, idToken)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Identity), args.Error(1)
}

func (m *MockIdentityService) LoginWithApple(ctx context.Context, idToken, authorizationCode string) (*model.Identity, error) {
	args := m.Called(ctx, idToken, authorizationCode)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Identity), args.Error(1)
}
