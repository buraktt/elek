package following

import (
	"context"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

type FollowingService interface {
	Follow(ctx context.Context, user, parent primitive.ObjectID, aType FollowingType) error
	Unfollow(ctx context.Context, user, parent primitive.ObjectID) error
}

type followingService struct {
	repo FollowingRepository
}

func NewFollowingService(repo FollowingRepository) FollowingService {
	return &followingService{
		repo: repo,
	}
}

func (s *followingService) Follow(ctx context.Context, user, parent primitive.ObjectID, aType FollowingType) error {
	following := &Following{
		User:   user,
		Parent: parent,
		Type:   aType,
	}
	return s.repo.Follow(ctx, following)
}

func (s *followingService) Unfollow(ctx context.Context, user, parent primitive.ObjectID) error {
	return s.repo.Unfollow(ctx, user, parent)
}
