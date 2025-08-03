package comment

import "elek/api/pkg/model"

import (
	"context"
	"elek/api/feed"
	"elek/api/user"
	"elek/api/vote"
	"errors"
	"log"
	"os"
	"time"

	"github.com/microcosm-cc/bluemonday"
)

type CommentService interface {
	Create(ctx context.Context, commentType model.EntityType, parent string, text string, createdBy string) (*model.Comment, error)
	List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error)
	IncrementLikes(ctx context.Context, id string) (*model.Comment, error)
	IncrementDislikes(ctx context.Context, id string) (*model.Comment, error)
	DecrementLikes(ctx context.Context, id string) (*model.Comment, error)
	DecrementDislikes(ctx context.Context, id string) (*model.Comment, error)
}

type commentService struct {
	repo        CommentRepository
	voteRepo    vote.VoteRepository
	userRepo    user.UserRepository
	feedService feed.FeedService
}

func NewService(repo CommentRepository, voteRepo vote.VoteRepository, userRepo user.UserRepository, feedService feed.FeedService) CommentService {
	return &commentService{
		repo:        repo,
		voteRepo:    voteRepo,
		userRepo:    userRepo,
		feedService: feedService,
	}
}

func (s *commentService) Create(ctx context.Context, commentType model.EntityType, parent string, text string, createdBy string) (*model.Comment, error) {
	choice := ""
	if commentType == model.QuestionType {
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

	comment := &model.Comment{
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

	commentUser, err := s.userRepo.FindByID(createdBy)
	if err != nil {
		log.Printf("could not find user: %v", err)
	}

	if commentUser != nil {
		comment.Name = commentUser.Name
		if commentUser.ProfileImage != "" {
			url := os.Getenv("S3_PUBLIC_URL") + "/" + commentUser.ProfileImage
			comment.ProfileImage = &url
		}
	}

	err = s.repo.IncrementCommentCount(ctx, commentType, parent)
	if err != nil {
		log.Printf("could not increment comment count: %v", err)
	}

	go func() {
		feedItem := model.FeedItemDB{
			Type:      "comment",
			Entities:  []string{parent, createdBy},
			Users:     []string{createdBy},
			Question:  &parent,
			Comment:   &comment.ID,
			CreatedAt: time.Now(),
		}
		err := s.feedService.Create(feedItem)
		if err != nil {
			log.Printf("could not create feed item: %v", err)
		}
	}()

	return comment, nil
}

func (s *commentService) List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error) {

	comments, err := s.repo.List(ctx, userId, commentType, parent, before, limit)
	if err != nil {
		return nil, err
	}
	if len(comments) == 0 {
		return nil, nil // No comments found
	}

	for i, comment := range comments {
		if comment.ProfileImage != nil && *comment.ProfileImage != "" {
			url := os.Getenv("S3_PUBLIC_URL") + "/" + *comment.ProfileImage
			comments[i].ProfileImage = &url
		} else {
			comments[i].ProfileImage = nil // Ensure nil if no image
		}
	}

	return comments, nil
}

func (s *commentService) IncrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.repo.IncrementLikes(ctx, id)
}

func (s *commentService) IncrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.repo.IncrementDislikes(ctx, id)
}

func (s *commentService) DecrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.repo.DecrementLikes(ctx, id)
}

func (s *commentService) DecrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.repo.DecrementDislikes(ctx, id)
}
