package question

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
)

type mockRepository struct {
	GetQuestionFunc       func(ctx context.Context, id string) (*Question, error)
	GetMyQuestionFunc     func(ctx context.Context, id string, userId string) (*MyQuestion, error)
	GetNextQuestionFunc   func(ctx context.Context, categoryId string, lastQuestionId string) (*Question, error)
	IncrementLikesFunc    func(ctx context.Context, id string) error
	DecrementLikesFunc    func(ctx context.Context, id string) error
	IncrementDislikesFunc func(ctx context.Context, id string) error
	DecrementDislikesFunc func(ctx context.Context, id string) error
	GetQuestionByIDFunc   func(ctx context.Context, id string) (*Question, error)
}

func (m *mockRepository) GetQuestion(ctx context.Context, id string) (*Question, error) {
	return m.GetQuestionFunc(ctx, id)
}

func (m *mockRepository) GetMyQuestion(ctx context.Context, id string, userId string) (*MyQuestion, error) {
	return m.GetMyQuestionFunc(ctx, id, userId)
}

func (m *mockRepository) GetNextQuestion(ctx context.Context, categoryId string, lastQuestionId string) (*Question, error) {
	return m.GetNextQuestionFunc(ctx, categoryId, lastQuestionId)
}

func (m *mockRepository) IncrementLikes(ctx context.Context, id string) error {
	return m.IncrementLikesFunc(ctx, id)
}

func (m *mockRepository) DecrementLikes(ctx context.Context, id string) error {
	return m.DecrementLikesFunc(ctx, id)
}

func (m *mockRepository) IncrementDislikes(ctx context.Context, id string) error {
	return m.IncrementDislikesFunc(ctx, id)
}

func (m *mockRepository) DecrementDislikes(ctx context.Context, id string) error {
	return m.DecrementDislikesFunc(ctx, id)
}

func (m *mockRepository) GetQuestionByID(ctx context.Context, id string) (*Question, error) {
	return m.GetQuestionByIDFunc(ctx, id)
}

func TestService_GetQuestion(t *testing.T) {
	repo := &mockRepository{
		GetMyQuestionFunc: func(ctx context.Context, id string, userId string) (*MyQuestion, error) {
			return &MyQuestion{ID: "question-id", Label: "Test Label", Choice: "choice-id"}, nil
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
