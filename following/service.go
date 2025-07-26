package following

import (
	"context"
)

type FollowingService interface {
	Follow(ctx context.Context, user, parent string, aType FollowingType) error
	Unfollow(ctx context.Context, user, parent string) error
}

type followingService struct {
	repo FollowingRepository
}

func NewService(repo FollowingRepository) FollowingService {
	return &followingService{
		repo: repo,
	}
}

func (s *followingService) Follow(ctx context.Context, user, parent string, aType FollowingType) error {
	following := &Following{
		User:   user,
		Parent: parent,
		Type:   aType,
	}
	return s.repo.Follow(ctx, following)
}

func (s *followingService) Unfollow(ctx context.Context, user, parent string) error {
	return s.repo.Unfollow(ctx, user, parent)
}
