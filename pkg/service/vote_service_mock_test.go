package service

import (
	"context"
	"elek/api/pkg/model"

	"github.com/stretchr/testify/mock"
)

type MockVoteService struct {
	mock.Mock
}

func (m *MockVoteService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockVoteService) SaveVote(ctx context.Context, userId string, questionId string, choiceId string) error {
	args := m.Called(ctx, userId, questionId, choiceId)
	return args.Error(0)
}

func (m *MockVoteService) GetMyVotes(ctx context.Context, userId string, before string, limit int) ([]model.MyVote, error) {
	args := m.Called(ctx, userId, before, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.MyVote), args.Error(1)
}

func (m *MockVoteService) GetVoters(ctx context.Context, userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	args := m.Called(ctx, userId, choiceId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.VoteWithVoter), args.Error(1)
}

func (m *MockVoteService) FindByUserAndQuestion(ctx context.Context, userId string, questionId string) (*model.Vote, error) {
	args := m.Called(ctx, userId, questionId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Vote), args.Error(1)
}

func (m *MockVoteService) GetSimilarity(ctx context.Context, currentUserId string, userId string) (*model.SimilarityResponse, error) {
	args := m.Called(ctx, currentUserId, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.SimilarityResponse), args.Error(1)
}
