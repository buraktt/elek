package mocks

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockReactionRepository struct {
	mock.Mock
}

func (m *MockReactionRepository) CreateReaction(ctx context.Context, reaction *model.Reaction) (*model.Reaction, error) {
	args := m.Called(ctx, reaction)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Reaction), args.Error(1)
}

func (m *MockReactionRepository) DeleteReaction(ctx context.Context, id string) error {
	args := m.Called(ctx, id)
	return args.Error(0)
}

func (m *MockReactionRepository) GetReaction(ctx context.Context, id string) (*model.Reaction, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Reaction), args.Error(1)
}
