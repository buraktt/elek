package comment

import (
	"context"
	"elek/api/vote"
	"errors"
	"log"

	"github.com/microcosm-cc/bluemonday"
)

type Service interface {
	Create(ctx context.Context, commentType Type, parent string, text string, createdBy string) (*Comment, error)
	List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error)
}

type service struct {
	repo     Repository
	voteRepo vote.Repository
}

func NewService(repo Repository, voteRepo vote.Repository) Service {
	return &service{
		repo:     repo,
		voteRepo: voteRepo,
	}
}

func (s *service) Create(ctx context.Context, commentType Type, parent string, text string, createdBy string) (*Comment, error) {
	choice := ""
	if commentType == QuestionType {
		vote, err := s.voteRepo.FindByUserAndQuestion(createdBy, parent)
		if err != nil {
			return nil, err
		}
		if vote == nil || vote.Choice == "" {
			return nil, errors.New("user has not voted on this question")
		}
		choice = vote.Choice
	}

	p := bluemonday.UGCPolicy()
	sanitizedText := p.Sanitize(text)

	comment := &Comment{
		Type:      commentType,
		Parent:    parent,
		Text:      sanitizedText,
		CreatedBy: createdBy,
		Choice:    choice,
		Likes:     0,
		Dislikes:  0,
	}
	comment.BeforeCreate()

	err := s.repo.Create(ctx, comment)
	if err != nil {
		return nil, err
	}

	err = s.repo.IncrementCommentCount(ctx, commentType, parent)
	if err != nil {
		log.Printf("could not increment comment count: %v", err)
	}

	return comment, nil
}

func (s *service) List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error) {
	return s.repo.List(ctx, commentType, parent, before, limit)
}
