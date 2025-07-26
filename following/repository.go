package following

import (
	"context"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type FollowingRepository interface {
	Follow(ctx context.Context, following *Following) error
	Unfollow(ctx context.Context, user, parent primitive.ObjectID) error
}

type mongoFollowingRepository struct {
	collection *mongo.Collection
}

func NewMongoFollowingRepository(db *mongo.Database) FollowingRepository {
	return &mongoFollowingRepository{
		collection: db.Collection("followings"),
	}
}

func (r *mongoFollowingRepository) Follow(ctx context.Context, following *Following) error {
	_, err := r.collection.InsertOne(ctx, following)
	return err
}

func (r *mongoFollowingRepository) Unfollow(ctx context.Context, user, parent primitive.ObjectID) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"user": user, "parent": parent})
	return err
}
