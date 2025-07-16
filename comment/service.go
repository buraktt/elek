package comment

import (
	"context"

	"github.com/microcosm-cc/bluemonday"
)

type Service interface {
	Create(ctx context.Context, commentType Type, parent string, text string, createdBy string) (*Comment, error)
	List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error)
}

type service struct {
	repo Repository
}

func NewService(repo Repository) Service {
	return &service{
		repo: repo,
	}
}

func (s *service) Create(ctx context.Context, commentType Type, parent string, text string, createdBy string) (*Comment, error) {
	p := bluemonday.UGCPolicy()
	sanitizedText := p.Sanitize(text)

	comment := &Comment{
		Type:      commentType,
		Parent:    parent,
		Text:      sanitizedText,
		CreatedBy: createdBy,
		Likes:     0,
		Dislikes:  0,
	}
	comment.BeforeCreate()

	err := s.repo.Create(ctx, comment)
	if err != nil {
		return nil, err
	}
	return comment, nil
}

func (s *service) List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error) {
	return s.repo.List(ctx, commentType, parent, before, limit)
}
