package mocks

import (
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockBadgeRepository struct {
	mock.Mock
}

func (m *MockBadgeRepository) Create(badge *model.Badge) error {
	args := m.Called(badge)
	return args.Error(0)
}

func (m *MockBadgeRepository) GetByUser(userID string) ([]*model.UserBadgeResponse, error) {
	args := m.Called(userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.UserBadgeResponse), args.Error(1)
}
