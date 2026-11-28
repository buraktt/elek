package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"fmt"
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

	// Clear cache for the user in background
	cacheKey := fmt.Sprintf(model.UserFollowedIdsCacheKey, userId)
	go func() {
		_ = s.svc.Cache().Delete(context.Background(), cacheKey)
	}()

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
	err := s.data.Following().Unfollow(ctx, user, parent)
	if err != nil {
		return err
	}

	// Clear cache for the user in background
	cacheKey := fmt.Sprintf(model.UserFollowedIdsCacheKey, user)
	go func() {
		_ = s.svc.Cache().Delete(context.Background(), cacheKey)
	}()

	return nil
}

func (s *FollowingService) GetFollowedUsers(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedUser, error) {
	return s.data.Following().GetFollowedUsers(ctx, userId, before, after, limit)
}

func (s *FollowingService) GetFollowedQuestions(ctx context.Context, userId string, before, after string, limit int) ([]model.FollowedQuestion, error) {
	return s.data.Following().GetFollowedQuestions(ctx, userId, before, after, limit)
}

func (s *FollowingService) GetFollowedIds(ctx context.Context, userId string) ([]string, error) {
	cacheKey := fmt.Sprintf(model.UserFollowedIdsCacheKey, userId)
	cached, err := s.svc.Cache().Get(ctx, cacheKey)
	if err == nil && cached != "" {
		var ids []string
		if err := json.Unmarshal([]byte(cached), &ids); err == nil {
			return ids, nil
		}
	}

	ids, err := s.data.Following().GetFollowedIds(ctx, userId)
	if err != nil {
		return nil, err
	}

	// Cache for 5 hours in background
	go func() {
		data, _ := json.Marshal(ids)
		_ = s.svc.Cache().Set(context.Background(), cacheKey, string(data), 5*time.Hour)
	}()

	return ids, nil
}
