package reaction

import (
	"context"
	"elek/api/question"
	"elek/api/user"
	"errors"
)

type Service interface {
	CreateReaction(ctx context.Context, userId string, reactionType Type, parent string, reactionEnum ReactionEnum) error
	DeleteReaction(ctx context.Context, userId string, id string) error
}

type service struct {
	repository      Repository
	userService     user.Service
	questionService question.Service
}

func NewService(repository Repository, userService user.Service, questionService question.Service) Service {
	return &service{
		repository:      repository,
		userService:     userService,
		questionService: questionService,
	}
}

func (s *service) CreateReaction(ctx context.Context, userId string, reactionType Type, parent string, reactionEnum ReactionEnum) error {
	existingReaction, err := s.repository.GetReactionByUserAndParent(ctx, userId, parent)
	if err != nil {
		// create
		reaction := &Reaction{
			User:     userId,
			Type:     reactionType,
			Parent:   parent,
			Reaction: reactionEnum,
		}

		err := s.repository.CreateReaction(ctx, reaction)
		if err != nil {
			return err
		}

		if reactionType == TypeQuestion {
			if reactionEnum == ReactionLike {
				return s.questionService.IncrementLikes(ctx, parent)
			}
			return s.questionService.IncrementDislikes(ctx, parent)
		}

		if reactionType == TypeUser {
			if reactionEnum == ReactionLike {
				return s.userService.IncrementLikes(parent)
			}
			return s.userService.IncrementDislikes(parent)
		}

	}

	if existingReaction.Reaction == reactionEnum {
		return nil
	}

	existingReaction.Reaction = reactionEnum
	err = s.repository.UpdateReaction(ctx, existingReaction)
	if err != nil {
		return err
	}

	if reactionType == TypeQuestion {
		if reactionEnum == ReactionLike {
			err = s.questionService.IncrementLikes(ctx, parent)
			if err != nil {
				return err
			}
			return s.questionService.DecrementDislikes(ctx, parent)
		}

		err = s.questionService.IncrementDislikes(ctx, parent)
		if err != nil {
			return err
		}
		return s.questionService.DecrementLikes(ctx, parent)
	}

	if reactionType == TypeUser {
		if reactionEnum == ReactionLike {
			err = s.userService.IncrementLikes(parent)
			if err != nil {
				return err
			}
			return s.userService.DecrementDislikes(parent)
		}
		err = s.userService.IncrementDislikes(parent)
		if err != nil {
			return err
		}
		return s.userService.DecrementLikes(parent)
	}

	return nil
}

func (s *service) DeleteReaction(ctx context.Context, userId string, id string) error {
	reaction, err := s.repository.GetReaction(ctx, id)
	if err != nil {
		return err
	}

	if reaction.User != userId {
		return errors.New("user is not the owner of the reaction")
	}

	err = s.repository.DeleteReaction(ctx, id)
	if err != nil {
		return err
	}

	if reaction.Type == TypeQuestion {
		if reaction.Reaction == ReactionLike {
			return s.questionService.DecrementLikes(ctx, reaction.Parent)
		}
		return s.questionService.DecrementDislikes(ctx, reaction.Parent)
	}

	if reaction.Type == TypeUser {
		if reaction.Reaction == ReactionLike {
			return s.userService.DecrementLikes(reaction.Parent)
		}
		return s.userService.DecrementDislikes(reaction.Parent)
	}

	return nil
}
