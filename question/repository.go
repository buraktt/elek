package question

import (
	"context"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	GetQuestion(ctx context.Context, id string) (*Question, error)
	GetNextQuestion(ctx context.Context, categoryId string, lastQuestionId string) (*Question, error)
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

func (r *repository) GetNextQuestion(ctx context.Context, categoryId string, lastQuestionId string) (*Question, error) {
	query := bson.M{
		"category": categoryId,
		"isActive": true,
	}

	if lastQuestionId != "" {
		query["_id"] = bson.M{"$gt": lastQuestionId}
	}

	opts := options.FindOne().SetSort(bson.D{{Key: "_id", Value: 1}})

	var question Question
	err := r.collection.FindOne(ctx, query, opts).Decode(&question)

	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}

	return &question, nil
}
