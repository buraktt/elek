package reaction

import (
	"context"
	"elek/api/comment"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"elek/api/question"
	"elek/api/user"
	"errors"
)

type ReactionService interface {
	CreateReaction(ctx context.Context, userId string, reactionType model.ReactionType, parent string, reactionEnum model.ReactionEnum) (*model.ReactionResponse, error)
	DeleteReaction(ctx context.Context, userId string, id string) error
}

type reactionService struct {
	repository      ReactionRepository
	userService     user.UserService
	questionService question.QuestionService
	commentService  comment.CommentService
	qdrantService   service.QdrantServiceInterface
}

func NewService(repository ReactionRepository, userService user.UserService, questionService question.QuestionService, commentService comment.CommentService, qdrantService service.QdrantServiceInterface) ReactionService {
	return &reactionService{
		repository:      repository,
		userService:     userService,
		questionService: questionService,
		commentService:  commentService,
		qdrantService:   qdrantService,
	}
}

func (s *reactionService) CreateReaction(ctx context.Context, userId string, reactionType model.ReactionType, parent string, reactionEnum model.ReactionEnum) (*model.ReactionResponse, error) {
	newReaction := &model.Reaction{
		User:     userId,
		Type:     reactionType,
		Parent:   parent,
		Reaction: reactionEnum,
	}

	previousReaction, err := s.repository.CreateReaction(ctx, newReaction)
	if err != nil {
		return nil, err
	}

	var likes, dislikes int

	if previousReaction == nil {
		// created
		if reactionType == model.ReactionTypeQuestion {
			var q *model.Question
			if reactionEnum == model.ReactionLike {
				q, err = s.questionService.IncrementLikes(ctx, parent)
			} else {
				q, err = s.questionService.IncrementDislikes(ctx, parent)
			}
			if err == nil {
				likes = q.Likes
				dislikes = q.Dislikes
			}
		}

		if reactionType == model.ReactionTypeUser {
			var u *model.User
			if reactionEnum == model.ReactionLike {
				u, err = s.userService.IncrementLikes(parent)
			} else {
				u, err = s.userService.IncrementDislikes(parent)
			}
			if err == nil {
				likes = u.Likes
				dislikes = u.Dislikes
			}
		}

		if reactionType == model.ReactionTypeComment {
			var c *model.Comment
			if reactionEnum == model.ReactionLike {
				c, err = s.commentService.IncrementLikes(ctx, parent)
			} else {
				c, err = s.commentService.IncrementDislikes(ctx, parent)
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
				_, err = s.questionService.IncrementLikes(ctx, parent)
				if err == nil {
					var q *model.Question
					q, err = s.questionService.DecrementDislikes(ctx, parent)
					if err == nil {
						likes = q.Likes
						dislikes = q.Dislikes
					}
				}
			} else {
				_, err = s.questionService.IncrementDislikes(ctx, parent)
				if err == nil {
					var q *model.Question
					q, err = s.questionService.DecrementLikes(ctx, parent)
					if err == nil {
						likes = q.Likes
						dislikes = q.Dislikes
					}
				}
			}
		}

		if reactionType == model.ReactionTypeUser {
			if reactionEnum == model.ReactionLike {
				_, err = s.userService.IncrementLikes(parent)
				if err == nil {
					var u *model.User
					u, err = s.userService.DecrementDislikes(parent)
					if err == nil {
						likes = u.Likes
						dislikes = u.Dislikes
					}
				}
			} else {
				_, err = s.userService.IncrementDislikes(parent)
				if err == nil {
					var u *model.User
					u, err = s.userService.DecrementLikes(parent)
					if err == nil {
						likes = u.Likes
						dislikes = u.Dislikes
					}
				}
			}
		}

		if reactionType == model.ReactionTypeComment {
			if reactionEnum == model.ReactionLike {
				_, err = s.commentService.IncrementLikes(ctx, parent)
				if err == nil {
					var c *model.Comment
					c, err = s.commentService.DecrementDislikes(ctx, parent)
					if err == nil {
						likes = c.Likes
						dislikes = c.Dislikes
					}
				}
			} else {
				_, err = s.commentService.IncrementDislikes(ctx, parent)
				if err == nil {
					var c *model.Comment
					c, err = s.commentService.DecrementLikes(ctx, parent)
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

func (s *reactionService) DeleteReaction(ctx context.Context, userId string, id string) error {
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

	if reaction.Type == model.ReactionTypeQuestion {
		if reaction.Reaction == model.ReactionLike {
			_, err = s.questionService.DecrementLikes(ctx, reaction.Parent)
		} else {
			_, err = s.questionService.DecrementDislikes(ctx, reaction.Parent)
		}
		return err
	}

	if reaction.Type == model.ReactionTypeUser {
		if reaction.Reaction == model.ReactionLike {
			_, err = s.userService.DecrementLikes(reaction.Parent)
		} else {
			_, err = s.userService.DecrementDislikes(reaction.Parent)
		}
		return err
	}

	if reaction.Type == model.ReactionTypeComment {
		if reaction.Reaction == model.ReactionLike {
			_, err = s.commentService.DecrementLikes(ctx, reaction.Parent)
		} else {
			_, err = s.commentService.DecrementDislikes(ctx, reaction.Parent)
		}
		return err
	}

	return nil
}
