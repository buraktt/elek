package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"errors"
)

type ReactionServiceInterface interface {
	SetSvc(svc ServiceInterface)
	CreateReaction(ctx context.Context, userId string, reactionType model.ReactionType, parent string, reactionEnum model.ReactionEnum) (*model.ReactionResponse, error)
	DeleteReaction(ctx context.Context, userId string, id string) error
}

type ReactionService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewReactionService(data data.DataInterface) ReactionServiceInterface {
	return &ReactionService{
		data: data,
	}
}
func (s *ReactionService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *ReactionService) CreateReaction(ctx context.Context, userId string, reactionType model.ReactionType, parent string, reactionEnum model.ReactionEnum) (*model.ReactionResponse, error) {
	newReaction := &model.Reaction{
		User:     userId,
		Type:     reactionType,
		Parent:   parent,
		Reaction: reactionEnum,
	}

	previousReaction, err := s.data.Reaction().CreateReaction(ctx, newReaction)
	if err != nil {
		return nil, err
	}

	var likes, dislikes int

	if previousReaction == nil {
		// created
		if reactionType == model.ReactionTypeQuestion {
			var q *model.Question
			if reactionEnum == model.ReactionLike {
				q, err = s.svc.Question().IncrementLikes(ctx, parent)
			} else {
				q, err = s.svc.Question().IncrementDislikes(ctx, parent)
			}
			if err == nil {
				likes = q.Likes
				dislikes = q.Dislikes
			}
		}

		if reactionType == model.ReactionTypeUser {
			var u *model.User
			if reactionEnum == model.ReactionLike {
				u, err = s.svc.User().IncrementLikes(ctx, parent)
			} else {
				u, err = s.svc.User().IncrementDislikes(ctx, parent)
			}
			if err == nil {
				likes = u.Likes
				dislikes = u.Dislikes
			}
		}

		if reactionType == model.ReactionTypeComment {
			var c *model.Comment
			if reactionEnum == model.ReactionLike {
				c, err = s.svc.Comment().IncrementLikes(ctx, parent)
			} else {
				c, err = s.svc.Comment().IncrementDislikes(ctx, parent)
			}
			if err == nil {
				likes = c.Likes
				dislikes = c.Dislikes
			}
		}
	}

	if previousReaction != nil {
		if previousReaction.Reaction == newReaction.Reaction {
			// no change
			return nil, nil
		}

		// updated
		if reactionType == model.ReactionTypeQuestion {
			if reactionEnum == model.ReactionLike {
				_, err = s.svc.Question().IncrementLikes(ctx, parent)
				if err == nil {
					var q *model.Question
					q, err = s.svc.Question().DecrementDislikes(ctx, parent)
					if err == nil {
						likes = q.Likes
						dislikes = q.Dislikes
					}
				}
			} else {
				_, err = s.svc.Question().IncrementDislikes(ctx, parent)
				if err == nil {
					var q *model.Question
					q, err = s.svc.Question().DecrementLikes(ctx, parent)
					if err == nil {
						likes = q.Likes
						dislikes = q.Dislikes
					}
				}
			}
		}

		if reactionType == model.ReactionTypeUser {
			if reactionEnum == model.ReactionLike {
				_, err = s.svc.User().IncrementLikes(ctx, parent)
				if err == nil {
					var u *model.User
					u, err = s.svc.User().DecrementDislikes(ctx, parent)
					if err == nil {
						likes = u.Likes
						dislikes = u.Dislikes
					}
				}
			} else {
				_, err = s.svc.User().IncrementDislikes(ctx, parent)
				if err == nil {
					var u *model.User
					u, err = s.svc.User().DecrementLikes(ctx, parent)
					if err == nil {
						likes = u.Likes
						dislikes = u.Dislikes
					}
				}
			}
		}

		if reactionType == model.ReactionTypeComment {
			if reactionEnum == model.ReactionLike {
				_, err = s.svc.Comment().IncrementLikes(ctx, parent)
				if err == nil {
					var c *model.Comment
					c, err = s.svc.Comment().DecrementDislikes(ctx, parent)
					if err == nil {
						likes = c.Likes
						dislikes = c.Dislikes
					}
				}
			} else {
				_, err = s.svc.Comment().IncrementDislikes(ctx, parent)
				if err == nil {
					var c *model.Comment
					c, err = s.svc.Comment().DecrementLikes(ctx, parent)
					if err == nil {
						likes = c.Likes
						dislikes = c.Dislikes
					}
				}
			}
		}
	}

	if err != nil {
		return nil, err
	}

	// if reactionType == TypeQuestion {
	// 	go func() {
	// 		err := s.qdrantService.UpdateUserVectorFromReaction(userId, parent, string(reactionEnum))
	// 		if err != nil {
	// 			log.Printf("failed to update user vector from reaction in qdrant: %v", err)
	// 		}
	// 	}()
	// }

	return &model.ReactionResponse{
		Parent:   parent,
		Likes:    likes,
		Dislikes: dislikes,
	}, nil
}

func (s *ReactionService) DeleteReaction(ctx context.Context, userId string, id string) error {
	reaction, err := s.data.Reaction().GetReaction(ctx, id)
	if err != nil {
		return err
	}

	if reaction.User != userId {
		return errors.New("user is not the owner of the reaction")
	}

	err = s.data.Reaction().DeleteReaction(ctx, id)
	if err != nil {
		return err
	}

	if reaction.Type == model.ReactionTypeQuestion {
		if reaction.Reaction == model.ReactionLike {
			_, err = s.svc.Question().DecrementLikes(ctx, reaction.Parent)
		} else {
			_, err = s.svc.Question().DecrementDislikes(ctx, reaction.Parent)
		}
		return err
	}

	if reaction.Type == model.ReactionTypeUser {
		if reaction.Reaction == model.ReactionLike {
			_, err = s.svc.User().DecrementLikes(ctx, reaction.Parent)
		} else {
			_, err = s.svc.User().DecrementDislikes(ctx, reaction.Parent)
		}
		return err
	}

	if reaction.Type == model.ReactionTypeComment {
		if reaction.Reaction == model.ReactionLike {
			_, err = s.svc.Comment().DecrementLikes(ctx, reaction.Parent)
		} else {
			_, err = s.svc.Comment().DecrementDislikes(ctx, reaction.Parent)
		}
		return err
	}

	return nil
}
