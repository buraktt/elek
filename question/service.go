package question

import "elek/api/pkg/model"

import (
	"context"
	"elek/api/user"
	"errors"
	"math/rand"
	"time"
)

type QuestionService interface {
	GetQuestion(ctx context.Context, id string) (*model.MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string) (*model.Question, error)
	IncrementLikes(ctx context.Context, id string) (*model.Question, error)
	DecrementLikes(ctx context.Context, id string) (*model.Question, error)
	IncrementDislikes(ctx context.Context, id string) (*model.Question, error)
	DecrementDislikes(ctx context.Context, id string) (*model.Question, error)
}

type questionService struct {
	repo           QuestionRepository
	userRepository user.UserRepository
}

func NewService(repo QuestionRepository, userRepository user.UserRepository) QuestionService {
	return &questionService{
		repo:           repo,
		userRepository: userRepository,
	}
}

func (s *questionService) GetQuestion(ctx context.Context, id string) (*model.MyQuestion, error) {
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

func (s *questionService) GetNextQuestion(ctx context.Context, userId string) (*model.Question, error) {
	user, err := s.userRepository.FindByID(userId)
	if err != nil {
		return nil, err
	}
	if user == nil {
		return nil, errors.New("user not found")
	}

	return s.getQuestion(ctx, userId, user.Categories)
}

func (s *questionService) getQuestion(ctx context.Context, userId string, categories []string) (*model.Question, error) {
	if len(categories) == 0 {
		return nil, nil
	}

	r := rand.New(rand.NewSource(time.Now().Unix()))
	randomCategory := categories[r.Intn(len(categories))]

	question, err := s.repo.GetNextQuestion(ctx, userId, randomCategory)
	if err != nil {
		return nil, err
	}

	if question != nil {
		return question, nil
	}

	var remainingCategories []string
	for _, c := range categories {
		if c != randomCategory {
			remainingCategories = append(remainingCategories, c)
		}
	}

	return s.getQuestion(ctx, userId, remainingCategories)
}

func (s *questionService) IncrementLikes(ctx context.Context, id string) (*model.Question, error) {
	return s.repo.IncrementLikes(ctx, id)
}

func (s *questionService) DecrementLikes(ctx context.Context, id string) (*model.Question, error) {
	return s.repo.DecrementLikes(ctx, id)
}

func (s *questionService) IncrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	return s.repo.IncrementDislikes(ctx, id)
}

func (s *questionService) DecrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	return s.repo.DecrementDislikes(ctx, id)
}
