package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockQdrantService struct {
	mock.Mock
}

func (m *MockQdrantService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockQdrantService) UpdateUserVector(ctx context.Context, userId string, questionId string, choiceId string) error {
	args := m.Called(ctx, userId, questionId, choiceId)
	return args.Error(0)
}

func (m *MockQdrantService) Search(ctx context.Context, userId string, limit uint64, scoreThreshold float32) ([]*model.SimilarUser, error) {
	args := m.Called(ctx, userId, limit, scoreThreshold)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.SimilarUser), args.Error(1)
}

func (m *MockQdrantService) ResetVotesCollection(ctx context.Context) error {
	args := m.Called(ctx)
	return args.Error(0)
}

func (m *MockQdrantService) BuildAndUpsertUserVector(ctx context.Context, userId string, votes []*model.UserVote) error {
	args := m.Called(ctx, userId, votes)
	return args.Error(0)
}
