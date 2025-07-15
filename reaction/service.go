package reaction

import (
	"context"
	"errors"
)

type Service interface {
	CreateReaction(ctx context.Context, userId string, reactionType Type, parent string, reactionEnum ReactionEnum) (*Reaction, error)
	DeleteReaction(ctx context.Context, userId string, id string) error
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{
		repository: repository,
	}
}

func (s *service) CreateReaction(ctx context.Context, userId string, reactionType Type, parent string, reactionEnum ReactionEnum) (*Reaction, error) {
	reaction := &Reaction{
		User:     userId,
		Type:     reactionType,
		Parent:   parent,
		Reaction: reactionEnum,
	}

	err := s.repository.CreateReaction(ctx, reaction)
	if err != nil {
		return nil, err
	}

	return reaction, nil
}

func (s *service) DeleteReaction(ctx context.Context, userId string, id string) error {
	reaction, err := s.repository.GetReaction(ctx, id)
	if err != nil {
		return err
	}

	if reaction.User != userId {
		return errors.New("user is not the owner of the reaction")
	}

	return s.repository.DeleteReaction(ctx, id)
}
