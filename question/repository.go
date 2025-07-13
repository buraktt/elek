package question

import (
	"context"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	GetQuestion(ctx context.Context, id string) (*Question, error)
	// Add other repository methods here
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("questions"),
	}
}

func (r *repository) GetQuestion(ctx context.Context, id string) (*Question, error) {
	var question Question
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&question)
	if err != nil {
		return nil, err
	}
	return &question, nil
}
