package reaction

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	CreateReaction(ctx context.Context, reaction *Reaction) (*mongo.UpdateResult, error)
	DeleteReaction(ctx context.Context, id string) error
	GetReaction(ctx context.Context, id string) (*Reaction, error)
	GetReactionByUserAndParent(ctx context.Context, userId string, parent string) (*Reaction, error)
	UpdateReaction(ctx context.Context, reaction *Reaction) error
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	collection := db.Collection("reactions")
	index := mongo.IndexModel{
		Keys: bson.D{
			{Key: "user", Value: 1},
			{Key: "parent", Value: 1},
		},
		Options: options.Index().SetUnique(true),
	}

	_, err := collection.Indexes().CreateOne(context.Background(), index)
	if err != nil {
		panic(err)
	}

	return &repository{
		collection: collection,
	}
}

func (r *repository) CreateReaction(ctx context.Context, reaction *Reaction) (*mongo.UpdateResult, error) {
	opts := options.Update().SetUpsert(true)
	filter := bson.M{"user": reaction.User, "parent": reaction.Parent}
	update := bson.M{
		"$set": bson.M{"reaction": reaction.Reaction},
		"$setOnInsert": bson.M{
			"_id":       ksuid.New().String(),
			"createdAt": time.Now(),
			"type":      reaction.Type,
			"user":      reaction.User,
			"parent":    reaction.Parent,
		},
	}
	return r.collection.UpdateOne(ctx, filter, update, opts)
}

func (r *repository) DeleteReaction(ctx context.Context, id string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *repository) GetReaction(ctx context.Context, id string) (*Reaction, error) {
	var reaction Reaction
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&reaction)
	if err != nil {
		return nil, err
	}
	return &reaction, nil
}
