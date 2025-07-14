package question

import (
	"context"
	"elek/api/vote"
	"testing"

	"github.com/stretchr/testify/assert"
)

type mockRepository struct {
	GetQuestionFunc     func(ctx context.Context, id string) (*Question, error)
	GetNextQuestionFunc func(ctx context.Context, categoryId string, lastQuestionId string) (*Question, error)
}

func (m *mockRepository) GetQuestion(ctx context.Context, id string) (*Question, error) {
	return m.GetQuestionFunc(ctx, id)
}

func (m *mockRepository) GetNextQuestion(ctx context.Context, categoryId string, lastQuestionId string) (*Question, error) {
	return m.GetNextQuestionFunc(ctx, categoryId, lastQuestionId)
}

type mockVoteService struct {
	FindByUserAndQuestionFunc func(userId string, questionId string) (*vote.Vote, error)
}

func (m *mockVoteService) FindByUserAndQuestion(userId string, questionId string) (*vote.Vote, error) {
	return m.FindByUserAndQuestionFunc(userId, questionId)
}

func (m *mockVoteService) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	return nil
}

func (m *mockVoteService) GetMyVotes(userId string, before string, limit int) ([]vote.MyVote, error) {
	return nil, nil
}

func TestService_GetQuestion(t *testing.T) {
	repo := &mockRepository{
		GetQuestionFunc: func(ctx context.Context, id string) (*Question, error) {
			return &Question{ID: "question-id", Label: "Test Label"}, nil
		},
	}
	voteService := &mockVoteService{
		FindByUserAndQuestionFunc: func(userId, questionId string) (*vote.Vote, error) {
			return &vote.Vote{Choice: "choice-id"}, nil
		},
	}

	service := NewService(repo, nil, voteService)

	ctx := context.WithValue(context.Background(), "userId", "user-id")
	question, err := service.GetQuestion(ctx, "some-id")
	assert.NoError(t, err)
	assert.NotNil(t, question)
	assert.Equal(t, "Test Label", question.Label)
	assert.Equal(t, "choice-id", question.Choice)
}
