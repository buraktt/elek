package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockChatService struct {
	mock.Mock
}

func (m *MockChatService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockChatService) CreateChat(ctx context.Context, withID string, message string) (*model.Chat, error) {
	args := m.Called(ctx, withID, message)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Chat), args.Error(1)
}

func (m *MockChatService) GetChat(ctx context.Context, id string, userID string) (*model.Chat, error) {
	args := m.Called(ctx, id, userID)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Chat), args.Error(1)
}

func (m *MockChatService) GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error) {
	args := m.Called(ctx, userID, before)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.Chat), args.Error(1)
}

func (m *MockChatService) GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error) {
	args := m.Called(ctx, chatID, before)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.Message), args.Error(1)
}

func (m *MockChatService) CreateMessage(ctx context.Context, chatID, senderID, content string, replyTo *string) (*model.Message, error) {
	args := m.Called(ctx, chatID, senderID, content, replyTo)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Message), args.Error(1)
}

func (m *MockChatService) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	args := m.Called(ctx, chatID, userID)
	return args.Error(0)
}
