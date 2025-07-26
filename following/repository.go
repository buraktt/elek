package following

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type FollowingRepository interface {
	Follow(ctx context.Context, following *Following) error
	Unfollow(ctx context.Context, user, parent string) error
}

type followingRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) FollowingRepository {
	index := mongo.IndexModel{
		Keys: bson.D{
			{Key: "user", Value: 1},
			{Key: "parent", Value: 1},
		},
		Options: options.Index().SetUnique(true),
	}
	_, err := db.Collection("followings").Indexes().CreateOne(context.Background(), index)
	if err != nil {
		panic(err)
	}
	return &followingRepository{
		collection: db.Collection("followings"),
	}
}

func (r *followingRepository) Follow(ctx context.Context, following *Following) error {
	following.ID = ksuid.New().String()
	following.CreatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, following)
	return err
}

func (r *followingRepository) Unfollow(ctx context.Context, user, parent string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"user": user, "parent": parent})
	return err
}
