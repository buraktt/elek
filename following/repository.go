package following

import (
	"context"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type FollowingRepository interface {
	Follow(ctx context.Context, following *Following) error
	Unfollow(ctx context.Context, user, parent string) error
}

type followingRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) FollowingRepository {
	return &followingRepository{
		collection: db.Collection("followings"),
	}
}

func (r *followingRepository) Follow(ctx context.Context, following *Following) error {
	_, err := r.collection.InsertOne(ctx, following)
	return err
}

func (r *followingRepository) Unfollow(ctx context.Context, user, parent string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"user": user, "parent": parent})
	return err
}
