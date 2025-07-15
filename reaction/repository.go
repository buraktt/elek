package reaction

import (
	"context"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	CreateReaction(ctx context.Context, reaction *Reaction) error
	DeleteReaction(ctx context.Context, id string) error
	GetReaction(ctx context.Context, id string) (*Reaction, error)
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

func (r *repository) CreateReaction(ctx context.Context, reaction *Reaction) error {
	reaction.BeforeCreate()
	_, err := r.collection.InsertOne(ctx, reaction)
	return err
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
