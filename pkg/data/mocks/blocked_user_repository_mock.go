package mocks

import (
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockBlockedUserRepository struct {
	mock.Mock
}

func (m *MockBlockedUserRepository) BlockUser(userID, blockedUserID string) error {
	args := m.Called(userID, blockedUserID)
	return args.Error(0)
}

func (m *MockBlockedUserRepository) RemoveBlock(userID, blockedUserID string) error {
	args := m.Called(userID, blockedUserID)
	return args.Error(0)
}

func (m *MockBlockedUserRepository) IsBlocked(userID, blockedUserID string) (bool, error) {
	args := m.Called(userID, blockedUserID)
	return args.Bool(0), args.Error(1)
}

func (m *MockBlockedUserRepository) GetBlockedUsers(userID, before, after string, limit int) ([]model.BlockedUserWithUser, error) {
	args := m.Called(userID, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.BlockedUserWithUser), args.Error(1)
}
