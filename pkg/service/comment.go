package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"errors"
	"log"
	"os"
	"time"

	"github.com/microcosm-cc/bluemonday"
)

type CommentServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Create(ctx context.Context, commentType model.EntityType, parent string, text string, createdBy string) (*model.Comment, error)
	List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error)
	IncrementLikes(ctx context.Context, id string) (*model.Comment, error)
	IncrementDislikes(ctx context.Context, id string) (*model.Comment, error)
	DecrementLikes(ctx context.Context, id string) (*model.Comment, error)
	DecrementDislikes(ctx context.Context, id string) (*model.Comment, error)
}

type CommentService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewCommentService(data data.DataInterface) CommentServiceInterface {
	return &CommentService{
		data: data,
	}
}
func (s *CommentService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *CommentService) Create(ctx context.Context, commentType model.EntityType, parent string, text string, createdBy string) (*model.Comment, error) {
	choice := ""
	if commentType == model.QuestionType {
		vote, err := s.data.Vote().FindByUserAndQuestion(ctx, createdBy, parent)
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

	err := s.data.Comment().Create(ctx, comment)
	if err != nil {
		return nil, err
	}

	commentUser, err := s.data.User().FindByID(ctx, createdBy)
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

	err = s.data.Comment().IncrementCommentCount(ctx, commentType, parent)
	if err != nil {
		log.Printf("could not increment comment count: %v", err)
	}

	go func() {
		ctx := context.Background()
		feedItem := model.FeedItemDB{
			Type:      "comment",
			Entities:  []string{parent, createdBy},
			Users:     []string{createdBy},
			Question:  &parent,
			Comment:   &comment.ID,
			CreatedAt: time.Now(),
		}
		err := s.svc.Feed().Create(ctx, feedItem)
		if err != nil {
			log.Printf("could not create feed item: %v", err)
		}
	}()

	return comment, nil
}

func (s *CommentService) List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error) {

	comments, err := s.data.Comment().List(ctx, userId, commentType, parent, before, limit)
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

func (s *CommentService) IncrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.data.Comment().IncrementLikes(ctx, id)
}

func (s *CommentService) IncrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.data.Comment().IncrementDislikes(ctx, id)
}

func (s *CommentService) DecrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.data.Comment().DecrementLikes(ctx, id)
}

func (s *CommentService) DecrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	return s.data.Comment().DecrementDislikes(ctx, id)
}
