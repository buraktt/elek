package chat

import (
	"context"

	"github.com/stretchr/testify/mock"
)

type MockRepository struct {
	mock.Mock
}

func NewMockRepository() RepositoryInterface {
	return &MockRepository{}
}

func (m *MockRepository) CreateChat(ctx context.Context, chat *Chat) error {
	args := m.Called(ctx, chat)
	return args.Error(0)
}

func (m *MockRepository) GetChat(ctx context.Context, id string, userID string) (*Chat, error) {
	args := m.Called(ctx, id, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*Chat), args.Error(1)
}

func (m *MockRepository) GetChats(ctx context.Context, userID string, before *string) ([]Chat, error) {
	args := m.Called(ctx, userID, before)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]Chat), args.Error(1)
}

func (m *MockRepository) GetMessages(ctx context.Context, chatID string, before *string) ([]Message, error) {
	args := m.Called(ctx, chatID, before)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]Message), args.Error(1)
}

func (m *MockRepository) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	args := m.Called(ctx, chatID, userID)
	return args.Error(0)
}

func (m *MockRepository) CreateMessage(ctx context.Context, message *Message) error {
	args := m.Called(ctx, message)
	return args.Error(0)
}
