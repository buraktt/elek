package question

import (
	"context"
	"elek/api/pkg/model"
	"testing"

	"github.com/stretchr/testify/assert"
)

type mockRepository struct {
	GetQuestionFunc       func(ctx context.Context, id string) (*model.Question, error)
	GetMyQuestionFunc     func(ctx context.Context, id string, userId string) (*model.MyQuestion, error)
	GetNextQuestionFunc   func(ctx context.Context, categoryId string, lastQuestionId string) (*model.Question, error)
	IncrementLikesFunc    func(ctx context.Context, id string) (*model.Question, error)
	DecrementLikesFunc    func(ctx context.Context, id string) (*model.Question, error)
	IncrementDislikesFunc func(ctx context.Context, id string) (*model.Question, error)
	DecrementDislikesFunc func(ctx context.Context, id string) (*model.Question, error)
}

func (m *mockRepository) GetQuestion(ctx context.Context, id string) (*model.Question, error) {
	return m.GetQuestionFunc(ctx, id)
}

func (m *mockRepository) GetMyQuestion(ctx context.Context, id string, userId string) (*model.MyQuestion, error) {
	return m.GetMyQuestionFunc(ctx, id, userId)
}

func (m *mockRepository) GetNextQuestion(ctx context.Context, categoryId string, lastQuestionId string) (*model.Question, error) {
	return m.GetNextQuestionFunc(ctx, categoryId, lastQuestionId)
}

func (m *mockRepository) IncrementLikes(ctx context.Context, id string) (*model.Question, error) {
	return m.IncrementLikesFunc(ctx, id)
}

func (m *mockRepository) DecrementLikes(ctx context.Context, id string) (*model.Question, error) {
	return m.DecrementLikesFunc(ctx, id)
}

func (m *mockRepository) IncrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	return m.IncrementDislikesFunc(ctx, id)
}

func (m *mockRepository) DecrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	return m.DecrementDislikesFunc(ctx, id)
}

func TestService_GetQuestion(t *testing.T) {
	repo := &mockRepository{
		GetMyQuestionFunc: func(ctx context.Context, id string, userId string) (*model.MyQuestion, error) {
			return &model.MyQuestion{ID: "question-id", Label: "Test Label", Choice: "choice-id"}, nil
		},
	}

	service := NewService(repo, nil)

	ctx := context.WithValue(context.Background(), "userId", "user-id")
	question, err := service.GetQuestion(ctx, "some-id")
	assert.NoError(t, err)
	assert.NotNil(t, question)
	assert.Equal(t, "Test Label", question.Label)
	assert.Equal(t, "choice-id", question.Choice)
}
