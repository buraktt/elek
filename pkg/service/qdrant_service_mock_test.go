package service

import (
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockQdrantService struct {
	mock.Mock
}

func (m *MockQdrantService) setSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockQdrantService) UpdateUserVector(userId string, questionId string, choiceId string) error {
	args := m.Called(userId, questionId, choiceId)
	return args.Error(0)
}

func (m *MockQdrantService) Search(userId string, limit uint64, scoreThreshold float32) ([]*model.SimilarUser, error) {
	args := m.Called(userId, limit, scoreThreshold)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]*model.SimilarUser), args.Error(1)
}

func (m *MockQdrantService) ResetVotesCollection() error {
	args := m.Called()
	return args.Error(0)
}

func (m *MockQdrantService) BuildAndUpsertUserVector(userId string, votes []*model.UserVote) error {
	args := m.Called(userId, votes)
	return args.Error(0)
}
