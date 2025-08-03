package reaction

import "elek/api/pkg/model"

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type ReactionRepository interface {
	CreateReaction(ctx context.Context, reaction *model.Reaction) (*model.Reaction, error)
	DeleteReaction(ctx context.Context, id string) error
	GetReaction(ctx context.Context, id string) (*model.Reaction, error)
}

type reactionRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) ReactionRepository {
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

	return &reactionRepository{
		collection: collection,
	}
}

func (r *reactionRepository) CreateReaction(ctx context.Context, reaction *model.Reaction) (*model.Reaction, error) {
	opts := options.FindOneAndUpdate().SetUpsert(true).SetReturnDocument(options.Before)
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

	var previousReaction model.Reaction
	err := r.collection.FindOneAndUpdate(ctx, filter, update, opts).Decode(&previousReaction)

	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}

	return &previousReaction, nil
}

func (r *reactionRepository) DeleteReaction(ctx context.Context, id string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
	return err
}

func (r *reactionRepository) GetReaction(ctx context.Context, id string) (*model.Reaction, error) {
	var reaction model.Reaction
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&reaction)
	if err != nil {
		return nil, err
	}
	return &reaction, nil
}
