package question

import (
	"context"
	"elek/api/user"
	"errors"
	"math/rand"
	"time"
)

type Service interface {
	GetQuestion(ctx context.Context, id string) (*MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string) (*Question, error)
	IncrementLikes(ctx context.Context, id string) error
	DecrementLikes(ctx context.Context, id string) error
	IncrementDislikes(ctx context.Context, id string) error
	DecrementDislikes(ctx context.Context, id string) error
	GetQuestionByID(ctx context.Context, id string) (*Question, error)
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

func (s *service) GetQuestion(ctx context.Context, id string) (*MyQuestion, error) {
	userId := ctx.Value("userId").(string)

	question, err := s.repo.GetMyQuestion(ctx, id, userId)
	if err != nil {
		return nil, err
	}

	if question == nil {
		return nil, errors.New("NOT_VOTED")
	}

	return question, nil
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

func (s *service) IncrementLikes(ctx context.Context, id string) error {
	return s.repo.IncrementLikes(ctx, id)
}

func (s *service) DecrementLikes(ctx context.Context, id string) error {
	return s.repo.DecrementLikes(ctx, id)
}

func (s *service) IncrementDislikes(ctx context.Context, id string) error {
	return s.repo.IncrementDislikes(ctx, id)
}

func (s *service) DecrementDislikes(ctx context.Context, id string) error {
	return s.repo.DecrementDislikes(ctx, id)
}

func (s *service) GetQuestionByID(ctx context.Context, id string) (*Question, error) {
	return s.repo.GetQuestionByID(ctx, id)
}
