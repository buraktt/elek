package following

import (
	"context"
	"elek/api/feed"
	"log"
	"time"
)

type FollowingService interface {
	Follow(ctx context.Context, userId, parent string, aType FollowingType) error
	Unfollow(ctx context.Context, userId, parent string) error
	GetFollowed(ctx context.Context, userId string, aType FollowingType, before, after string, limit int) ([]FollowedUser, error)
}

type followingService struct {
	repo        FollowingRepository
	feedService feed.FeedService
}

func NewService(repo FollowingRepository, feedService feed.FeedService) FollowingService {
	return &followingService{
		repo:        repo,
		feedService: feedService,
	}
}

func (s *followingService) Follow(ctx context.Context, userId, parent string, aType FollowingType) error {
	following := &Following{
		User:   userId,
		Parent: parent,
		Type:   aType,
	}

	if err := s.repo.Follow(ctx, following); err != nil {
		return err
	}

	go func() {
		feedItem := feed.FeedItemDB{
			Type:      "following",
			Entities:  []string{parent, userId},
			Users:     []string{userId},
			CreatedAt: time.Now(),
		}
		if aType == FollowingTypeQuestion {
			feedItem.Question = &parent
		}
		if aType == FollowingTypeUser {
			feedItem.Users = append(feedItem.Users, userId)
			feedItem.Meta = map[string]any{
				"followerId": userId,
			}
		}
		err := s.feedService.Create(feedItem)
		if err != nil {
			log.Printf("could not create feed item: %v", err)
		}
	}()

	return nil
}

func (s *followingService) Unfollow(ctx context.Context, user, parent string) error {
	return s.repo.Unfollow(ctx, user, parent)
}

func (s *followingService) GetFollowed(ctx context.Context, userId string, aType FollowingType, before, after string, limit int) ([]FollowedUser, error) {
	return s.repo.GetFollowed(ctx, userId, aType, before, after, limit)
}
