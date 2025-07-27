package comment

import (
	"context"
	"os"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type CommentRepository interface {
	Create(ctx context.Context, comment *Comment) error
	List(ctx context.Context, userId string, commentType Type, parent string, before string, limit int) ([]*Comment, error)
	IncrementCommentCount(ctx context.Context, commentType Type, parentId string) error
	IncrementLikes(ctx context.Context, id string) (*Comment, error)
	IncrementDislikes(ctx context.Context, id string) (*Comment, error)
	DecrementLikes(ctx context.Context, id string) (*Comment, error)
	DecrementDislikes(ctx context.Context, id string) (*Comment, error)
}

type commentRepository struct {
	db *mongo.Database
}

func NewRepository(db *mongo.Database) CommentRepository {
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

	return &commentRepository{
		db: db,
	}
}

func (r *commentRepository) Create(ctx context.Context, comment *Comment) error {
	_, err := r.db.Collection("comments").InsertOne(ctx, comment)
	return err
}

func (r *commentRepository) IncrementCommentCount(ctx context.Context, commentType Type, parentId string) error {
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

func (r *commentRepository) List(ctx context.Context, userId string, commentType Type, parent string, before string, limit int) ([]*Comment, error) {
	matchStage := bson.M{
		"type":   commentType,
		"parent": parent,
	}
	if before != "" {
		matchStage["_id"] = bson.M{"$lt": before}
	}

	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: matchStage}},
		{{Key: "$sort", Value: bson.D{{Key: "_id", Value: -1}}}},
		{{Key: "$limit", Value: limit}},
		{{Key: "$lookup", Value: bson.M{
			"from":         "users",
			"localField":   "createdBy",
			"foreignField": "_id",
			"as":           "user",
		}}},
		{{Key: "$unwind", Value: "$user"}},
		{{Key: "$addFields", Value: bson.M{
			"name": "$user.name",
			"profileImage": bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$eq": []any{"$user._id", userId},
					},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$user.profileImage"}},
					"else": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$and": []bson.M{
									{"$ne": []any{"$user._id", userId}},
									{"$eq": []any{"$user.isProfileImageSafe", true}},
								},
							},
							"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$user.profileImage"}},
							"else": nil,
						},
					},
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

func (r *commentRepository) updateReactionCount(ctx context.Context, id string, field string, value int) (*Comment, error) {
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

func (r *commentRepository) IncrementLikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "likes", 1)
}

func (r *commentRepository) IncrementDislikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "dislikes", 1)
}

func (r *commentRepository) DecrementLikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "likes", -1)
}

func (r *commentRepository) DecrementDislikes(ctx context.Context, id string) (*Comment, error) {
	return r.updateReactionCount(ctx, id, "dislikes", -1)
}
