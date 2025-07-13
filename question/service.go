package question

import (
	"context"
)

type Service interface {
	GetQuestion(ctx context.Context, id string) (*Question, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{
		repo: repo,
	}
}

func (s *service) GetQuestion(ctx context.Context, id string) (*Question, error) {
	return s.repo.GetQuestion(ctx, id)
}
