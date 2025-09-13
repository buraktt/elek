package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"errors"
	"fmt"
	"log"
	"math/rand"
	"strconv"
	"time"
)

type QuestionServiceInterface interface {
	SetSvc(svc ServiceInterface)
	GetQuestion(ctx context.Context, id string) (*model.MyQuestion, error)
	GetNextQuestion(ctx context.Context, userId string) (*model.Question, error)
	GetQuestionForVote(ctx context.Context, id string) (*model.NextQuestion, error)
	GetLastQuestion(ctx context.Context) (*model.MyQuestion, error)
	IncrementLikes(ctx context.Context, id string) (*model.Question, error)
	DecrementLikes(ctx context.Context, id string) (*model.Question, error)
	IncrementDislikes(ctx context.Context, id string) (*model.Question, error)
	DecrementDislikes(ctx context.Context, id string) (*model.Question, error)
}

type QuestionService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewQuestionService(data data.DataInterface) QuestionServiceInterface {
	return &QuestionService{
		data: data,
	}
}
func (s *QuestionService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *QuestionService) GetQuestion(ctx context.Context, id string) (*model.MyQuestion, error) {
	userId := ctx.Value(model.UserIDKey).(string)

	question, err := s.data.Question().GetMyQuestion(ctx, id, userId)
	if err != nil {
		return nil, err
	}

	if question == nil {
		return nil, errors.New("NOT_VOTED")
	}

	return question, nil
}

func (s *QuestionService) GetQuestionForVote(ctx context.Context, id string) (*model.NextQuestion, error) {
	// Load the plain question (no user-specific fields) and convert to NextQuestion
	question, err := s.data.Question().GetQuestion(ctx, id)
	if err != nil {
		return nil, err
	}
	if question == nil {
		return nil, nil
	}

	var nextQuestion model.NextQuestion
	nextQuestion.ID = question.ID
	nextQuestion.Text = question.Text
	for _, choice := range question.Choices {
		nextQuestion.Choices = append(nextQuestion.Choices, model.NextQuestionChoice{
			ID:   choice.ID,
			Text: choice.Text,
		})
	}
	nextQuestion.Category = question.Category

	return &nextQuestion, nil
}

func (s *QuestionService) GetNextQuestion(ctx context.Context, userId string) (*model.Question, error) {
	canContinue, err := s.svc.Badge().HasBadges(ctx, userId, nil, []string{model.BadgeVoteNotAllowed})
	if err != nil {
		return nil, err
	}
	log.Printf("User %s can continue voting: %v", userId, canContinue)

	if !canContinue {
		return nil, model.ErrBadge
	}

	voteCount, err := s.svc.Cache().Get(ctx, fmt.Sprintf(model.UserVoteCountCacheKey, userId))
	if err == nil {
		count, err := strconv.Atoi(voteCount)
		if err == nil && count >= 30 {
			hasUnlimited, err := s.svc.Badge().HasBadges(ctx, userId, []string{model.BadgeModerator}, nil)
			if err != nil {
				return nil, err
			}
			if !hasUnlimited {
				return nil, model.ErrBadge
			}
		}
	}

	userCategories, userLabels, err := s.svc.User().GetQuestionFiltersByUser(ctx, userId)
	if err != nil {
		return nil, err
	}

	return s.getQuestion(ctx, userId, userCategories, userLabels)
}

func (s *QuestionService) getQuestion(ctx context.Context, userId string, categories []string, labels []string) (*model.Question, error) {
	if len(categories) == 0 {
		return nil, nil
	}

	r := rand.New(rand.NewSource(time.Now().Unix()))
	randomCategory := categories[r.Intn(len(categories))]

	question, err := s.data.Question().GetNextQuestion(ctx, userId, randomCategory, labels)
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

	return s.getQuestion(ctx, userId, remainingCategories, labels)
}

func (s *QuestionService) GetLastQuestion(ctx context.Context) (*model.MyQuestion, error) {
	userId := ctx.Value(model.UserIDKey).(string)
	return s.data.Question().GetLastQuestion(ctx, userId)
}

func (s *QuestionService) IncrementLikes(ctx context.Context, id string) (*model.Question, error) {
	return s.data.Question().IncrementLikes(ctx, id)
}

func (s *QuestionService) DecrementLikes(ctx context.Context, id string) (*model.Question, error) {
	return s.data.Question().DecrementLikes(ctx, id)
}

func (s *QuestionService) IncrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	return s.data.Question().IncrementDislikes(ctx, id)
}

func (s *QuestionService) DecrementDislikes(ctx context.Context, id string) (*model.Question, error) {
	return s.data.Question().DecrementDislikes(ctx, id)
}
