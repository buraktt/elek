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
	IncrementLikes(ctx context.Context, id string) (*Comment, error)
	IncrementDislikes(ctx context.Context, id string) (*Comment, error)
	DecrementLikes(ctx context.Context, id string) (*Comment, error)
	DecrementDislikes(ctx context.Context, id string) (*Comment, error)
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
	matchStage := bson.M{
		"type":   commentType,
		"parent": parent,
	}
	if before != "" {
		matchStage["_id"] = bson.M{"$lt": before}
	}

	pipeline := mongo.Pipeline{
		{{"$match", matchStage}},
		{{"$sort", bson.D{{Key: "_id", Value: -1}}}},
		{{"$limit", limit}},
		{{"$lookup", bson.M{
			"from":         "users",
			"localField":   "createdBy",
			"foreignField": "_id",
			"as":           "user",
		}}},
		{{"$unwind", "$user"}},
		{{"$addFields", bson.M{
			"name": "$user.name",
			"profileImage": bson.M{
				"$cond": bson.M{
					"if":   bson.M{"$eq": []interface{}{"$user.isProfileImageSafe", true}},
					"then": "$user.profileImage",
					"else": nil,
				},
			},
		}}},
	}

	cursor, err := r.db.Collection("comments").Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var comments []*Comment
	if err = cursor.All(ctx, &comments); err != nil {
		return nil, err
	}
	return comments, nil
}

func (r *repository) updateReactionCount(ctx context.Context, id string, field string, value int) (*Comment, error) {
	var comment Comment
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.db.Collection("comments").FindOneAndUpdate(
		ctx,
		bson.M{"_id": id},
		bson.M{"$inc": bson.M{field: value}},
		opts,
	).Decode(&comment)
	if err != nil {
		return nil, err
	}
	return &comment, nil
}

func (r *repository) IncrementLikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "likes", 1)
}

func (r *repository) IncrementDislikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "dislikes", 1)
}

func (r *repository) DecrementLikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "likes", -1)
}

func (r *repository) DecrementDislikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "dislikes", -1)
}
