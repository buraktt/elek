package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"log"
	"time"
)

type FollowingServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Follow(ctx context.Context, userId, parent string, aType model.FollowingType) error
	Unfollow(ctx context.Context, userId, parent string) error
	GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error)
	GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error)
	GetFollowedIds(ctx context.Context, userId string) ([]string, error)
}

type FollowingService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewFollowingService(data data.DataInterface) FollowingServiceInterface {
	return &FollowingService{
		data: data,
	}
}
func (s *FollowingService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *FollowingService) Follow(ctx context.Context, userId, parent string, aType model.FollowingType) error {
	following := &model.Following{
		User:   userId,
		Parent: parent,
		Type:   aType,
	}

	if err := s.data.Following().Follow(ctx, following); err != nil {
		return err
	}

	go func() {
		feedItem := model.FeedItemDB{
			Type:      "following",
			Entities:  []string{parent, userId},
			Users:     []string{userId},
			CreatedAt: time.Now(),
		}
		if aType == model.FollowingTypeQuestion {
			feedItem.Question = &parent
		}
		if aType == model.FollowingTypeUser {
			feedItem.Users = append(feedItem.Users, userId)
			feedItem.Meta = map[string]any{
				"followerId": userId,
			}
		}
		err := s.svc.Feed().Create(context.Background(), feedItem)
		if err != nil {
			log.Printf("could not create feed item: %v", err)
		}
	}()

	return nil
}

func (s *FollowingService) Unfollow(ctx context.Context, user, parent string) error {
	return s.data.Following().Unfollow(ctx, user, parent)
}

func (s *FollowingService) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error) {
	return s.data.Following().GetFollowedUsers(ctx, userId, before, after, limit)
}

func (s *FollowingService) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error) {
	return s.data.Following().GetFollowedQuestions(ctx, userId, before, after, limit)
}

func (s *FollowingService) GetFollowedIds(ctx context.Context, userId string) ([]string, error) {
	return s.data.Following().GetFollowedIds(ctx, userId)
}
