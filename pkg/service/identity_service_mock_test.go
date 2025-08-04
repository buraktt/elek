package service

import (
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockIdentityService struct {
	mock.Mock
}

func (m *MockIdentityService) setSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockIdentityService) Create(identity, userID, password string) error {
	args := m.Called(identity, userID, password)
	return args.Error(0)
}

func (m *MockIdentityService) FindByIdentity(identity string) (*model.Identity, error) {
	args := m.Called(identity)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Identity), args.Error(1)
}

func (m *MockIdentityService) Login(email, password string) (*model.Identity, error) {
	args := m.Called(email, password)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Identity), args.Error(1)
}
