package question

import (
	"context"
	"elek/api/user"
	"elek/api/vote"
	"errors"
	"math/rand"
	"time"
)

type Service interface {
	GetQuestion(ctx context.Context, id string) (*MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string) (*Question, error)
}

type service struct {
	repo           Repository
	userRepository user.Repository
	voteService    vote.Service
}

func NewService(repo Repository, userRepository user.Repository, voteService vote.Service) Service {
	return &service{
		repo:           repo,
		userRepository: userRepository,
		voteService:    voteService,
	}
}

func (s *service) GetQuestion(ctx context.Context, id string) (*MyQuestion, error) {
	userId := ctx.Value("userId").(string)

	question, err := s.repo.GetQuestion(ctx, id)
	if err != nil {
		return nil, err
	}

	vote, err := s.voteService.FindByUserAndQuestion(userId, question.ID)
	if err != nil {
		return nil, err
	}

	if vote == nil {
		return nil, errors.New("NOT_VOTED")
	}

	myQuestion := &MyQuestion{
		ID:        question.ID,
		Label:     question.Label,
		Category:  question.Category,
		CreatedAt: question.CreatedAt,
		Choices:   question.Choices,
		Votes:     question.Votes,
		Likes:     question.Likes,
		Dislikes:  question.Dislikes,
		Skips:     question.Skips,
		CreatedBy: question.CreatedBy,
		Choice:    vote.Choice,
	}

	return myQuestion, nil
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
