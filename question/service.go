package question

import (
	"context"
	"elek/api/user"
	"errors"
	"math/rand"
	"time"
)

type Service interface {
	GetQuestion(ctx context.Context, id string) (*Question, error)
	GetNextQuestion(ctx context.Context, userId string) (*Question, error)
}

type service struct {
	repo           Repository
	userRepository user.Repository
}

func NewService(repo Repository, userRepository user.Repository) Service {
	return &service{
		repo:           repo,
		userRepository: userRepository,
	}
}

func (s *service) GetQuestion(ctx context.Context, id string) (*Question, error) {
	return s.repo.GetQuestion(ctx, id)
}

type userCategory struct {
	ID             string
	IsActive       bool
	LastQuestionId string
}

func (s *service) GetNextQuestion(ctx context.Context, userId string) (*Question, error) {
	user, err := s.userRepository.FindByID(userId)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, errors.New("user not found")
	}

	var activeCategories []userCategory
	for _, c := range user.Categories {
		if c.IsActive {
			activeCategories = append(activeCategories, userCategory{
				ID:             c.ID,
				IsActive:       c.IsActive,
				LastQuestionId: c.LastQuestionId,
			})
		}
	}

	return s.getQuestion(ctx, activeCategories)
}

func (s *service) getQuestion(ctx context.Context, categories []userCategory) (*Question, error) {
	if len(categories) == 0 {
		return nil, nil
	}

	r := rand.New(rand.NewSource(time.Now().Unix()))
	randomCategory := categories[r.Intn(len(categories))]

	question, err := s.repo.GetNextQuestion(ctx, randomCategory.ID, randomCategory.LastQuestionId)
	if err != nil {
		return nil, err
	}

	if question != nil {
		return question, nil
	}

	var remainingCategories []userCategory
	for _, c := range categories {
		if c.ID != randomCategory.ID {
			remainingCategories = append(remainingCategories, c)
		}
	}

	return s.getQuestion(ctx, remainingCategories)
}
