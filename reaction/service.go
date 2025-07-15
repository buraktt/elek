package reaction

import (
	"context"
	"elek/api/question"
	"elek/api/user"
	"errors"
)

type Service interface {
	CreateReaction(ctx context.Context, userId string, reactionType Type, parent string, reactionEnum ReactionEnum) (*ReactionResponse, error)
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

func (s *service) CreateReaction(ctx context.Context, userId string, reactionType Type, parent string, reactionEnum ReactionEnum) (*ReactionResponse, error) {
	reaction := &Reaction{
		User:     userId,
		Type:     reactionType,
		Parent:   parent,
		Reaction: reactionEnum,
	}

	result, err := s.repository.CreateReaction(ctx, reaction)
	if err != nil {
		return nil, err
	}

	if result.UpsertedCount > 0 {
		// created
		if reactionType == TypeQuestion {
			if reactionEnum == ReactionLike {
				err = s.questionService.IncrementLikes(ctx, parent)
			} else {
				err = s.questionService.IncrementDislikes(ctx, parent)
			}
		}

		if reactionType == TypeUser {
			if reactionEnum == ReactionLike {
				err = s.userService.IncrementLikes(parent)
			} else {
				err = s.userService.IncrementDislikes(parent)
			}
		}
	}

	if result.ModifiedCount > 0 {
		// updated
		if reactionType == TypeQuestion {
			if reactionEnum == ReactionLike {
				err = s.questionService.IncrementLikes(ctx, parent)
				if err == nil {
					err = s.questionService.DecrementDislikes(ctx, parent)
				}
			} else {
				err = s.questionService.IncrementDislikes(ctx, parent)
				if err == nil {
					err = s.questionService.DecrementLikes(ctx, parent)
				}
			}
		}

		if reactionType == TypeUser {
			if reactionEnum == ReactionLike {
				err = s.userService.IncrementLikes(parent)
				if err == nil {
					err = s.userService.DecrementDislikes(parent)
				}
			} else {
				err = s.userService.IncrementDislikes(parent)
				if err == nil {
					err = s.userService.DecrementLikes(parent)
				}
			}
		}
	}

	if err != nil {
		return nil, err
	}

	if reactionType == TypeQuestion {
		question, err := s.questionService.GetQuestionByID(ctx, parent)
		if err != nil {
			return nil, err
		}
		return &ReactionResponse{
			Parent:   parent,
			Likes:    question.Likes,
			Dislikes: question.Dislikes,
		}, nil
	}

	if reactionType == TypeUser {
		user, err := s.userService.GetMe(parent)
		if err != nil {
			return nil, err
		}
		return &ReactionResponse{
			Parent:   parent,
			Likes:    user.Likes,
			Dislikes: user.Dislikes,
		}, nil
	}

	return nil, errors.New("invalid reaction type")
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
