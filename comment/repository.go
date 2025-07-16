package comment

import (
	"context"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	Create(ctx context.Context, comment *Comment) error
	List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	collection := db.Collection("comments")
	indexModel := mongo.IndexModel{
		Keys: bson.D{
			{Key: "type", Value: 1},
			{Key: "parent", Value: 1},
			{Key: "createdBy", Value: 1},
		},
	}
	_, err := collection.Indexes().CreateOne(context.Background(), indexModel)
	if err != nil {
		panic(err)
	}

	return &repository{
		collection: collection,
	}
}

func (r *repository) Create(ctx context.Context, comment *Comment) error {
	_, err := r.collection.InsertOne(ctx, comment)
	return err
}

func (r *repository) List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error) {
	var comments []*Comment
	opts := options.Find().
		SetSort(bson.D{{Key: "_id", Value: -1}}).
		SetLimit(int64(limit))

	query := bson.M{
		"type":   commentType,
		"parent": parent,
	}

	if before != "" {
		query["_id"] = bson.M{"$lt": before}
	}

	cursor, err := r.collection.Find(ctx, query, opts)
	if err != nil {
		return nil, err
	}
	if err = cursor.All(ctx, &comments); err != nil {
		return nil, err
	}
	return comments, nil
}
