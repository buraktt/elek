package following

import (
	"context"
	"elek/api/feed"
)

type FollowingService interface {
	Follow(ctx context.Context, user, parent string, aType FollowingType) error
	Unfollow(ctx context.Context, user, parent string) error
}

type followingService struct {
	repo      FollowingRepository
	feedSvc feed.FeedService
}

func NewService(repo FollowingRepository, feedSvc feed.FeedService) FollowingService {
	return &followingService{
		repo:      repo,
		feedSvc: feedSvc,
	}
}

func (s *followingService) Follow(ctx context.Context, user, parent string, aType FollowingType) error {
	following := &Following{
		User:   user,
		Parent: parent,
		Type:   aType,
	}

	if err := s.repo.Follow(ctx, following); err != nil {
		return err
	}

	go func() {
		feedItem := feed.FeedItemDB{
			Type: "following",
		}

		if aType == FollowingTypeQuestion {
			feedItem.Question = &parent
			feedItem.Entities = []string{"question:" + parent}
		}

		if aType == FollowingTypeUser {
			feedItem.Users = []string{parent}
			feedItem.Entities = []string{"user:" + parent}
		}

		s.feedSvc.Create(feedItem)
	}()

	return nil
}

func (s *followingService) Unfollow(ctx context.Context, user, parent string) error {
	return s.repo.Unfollow(ctx, user, parent)
}
