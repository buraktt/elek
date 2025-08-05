package service

import (
	"github.com/stretchr/testify/mock"
)

type MockRefreshTokenService struct {
	mock.Mock
}

func (m *MockRefreshTokenService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockRefreshTokenService) Create(userID string, userAgent string) (string, error) {
	args := m.Called(userID, userAgent)
	return args.String(0), args.Error(1)
}

func (m *MockRefreshTokenService) Validate(token string) (string, error) {
	args := m.Called(token)
	return args.String(0), args.Error(1)
}
