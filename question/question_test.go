package question

import (
	"context"
	"elek/api/user"
	"testing"

	"github.com/segmentio/ksuid"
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

func TestService_GetQuestion(t *testing.T) {
	repo := &mockRepository{
		GetQuestionFunc: func(ctx context.Context, id string) (*Question, error) {
			return &Question{ID: ksuid.New().String(), Label: "Test Label", TargetOrientation: user.FemaleSearchingFemale}, nil
		},
	}
	service := NewService(repo, nil)

	question, err := service.GetQuestion(context.Background(), "some-id")
	assert.NoError(t, err)
	assert.NotNil(t, question)
	assert.Equal(t, "Test Label", question.Label)
	assert.Equal(t, user.FemaleSearchingFemale, question.TargetOrientation)
}
