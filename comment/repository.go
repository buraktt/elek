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
	IncrementCommentCount(ctx context.Context, commentType Type, parentId string) error
}

type repository struct {
	db *mongo.Database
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
		db: db,
	}
}

func (r *repository) Create(ctx context.Context, comment *Comment) error {
	_, err := r.db.Collection("comments").InsertOne(ctx, comment)
	return err
}

func (r *repository) IncrementCommentCount(ctx context.Context, commentType Type, parentId string) error {
	var collectionName string
	switch commentType {
	case UserType:
		collectionName = "users"
	case QuestionType:
		collectionName = "questions"
	case CommentType:
		collectionName = "comments"
	default:
		return nil
	}

	_, err := r.db.Collection(collectionName).UpdateOne(
		ctx,
		bson.M{"_id": parentId},
		bson.M{"$inc": bson.M{"comments": 1}},
	)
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

	cursor, err := r.db.Collection("comments").Find(ctx, query, opts)
	if err != nil {
		return nil, err
	}
	if err = cursor.All(ctx, &comments); err != nil {
		return nil, err
	}
	return comments, nil
}
