package data

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/util/database"
	"sync"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type CommentRepositoryInterface interface {
	Create(ctx context.Context, comment *model.Comment) error
	List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error)
	IncrementCommentCount(ctx context.Context, commentType model.EntityType, parentId string) error
	IncrementLikes(ctx context.Context, id string) (*model.Comment, error)
	IncrementDislikes(ctx context.Context, id string) (*model.Comment, error)
	DecrementLikes(ctx context.Context, id string) (*model.Comment, error)
	DecrementDislikes(ctx context.Context, id string) (*model.Comment, error)
}

type CommentRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	COMMENT_COLLECTION_NAME = "comments"
)

var (
	commentRepositoryInstance *CommentRepository
	commentRepositoryOnce     sync.Once
)

func NewCommentRepository(db mongo.Database) CommentRepositoryInterface {
	commentRepositoryOnce.Do(func() {
		collection := db.Collection(COMMENT_COLLECTION_NAME)
		indexModel := mongo.IndexModel{
			Keys: bson.D{
				{Key: "type", Value: 1},
				{Key: "parent", Value: 1},
				{Key: "_id", Value: -1},
			},
		}
		_, err := collection.Indexes().CreateOne(context.Background(), indexModel)
		if err != nil {
			panic(err)
		}
		commentRepositoryInstance = &CommentRepository{
			database:   db,
			collection: collection,
		}
	})

	return commentRepositoryInstance
}

func (r *CommentRepository) Create(ctx context.Context, comment *model.Comment) error {
	_, err := r.collection.InsertOne(ctx, comment)
	return err
}

func (r *CommentRepository) IncrementCommentCount(ctx context.Context, commentType model.EntityType, parentId string) error {
	var collectionName string
	switch commentType {
	case model.UserType:
		collectionName = "users"
	case model.QuestionType:
		collectionName = "questions"
	case model.CommentType:
		collectionName = "comments"
	default:
		return nil
	}

	_, err := r.database.Collection(collectionName).UpdateOne(
		ctx,
		bson.M{"_id": parentId},
		bson.M{"$inc": bson.M{"comments": 1}},
	)
	return err
}

func (r *CommentRepository) List(ctx context.Context, userId string, commentType model.EntityType, parent string, before string, limit int) ([]*model.Comment, error) {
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
			"name":         "$user.name",
			"profileImage": database.ProfileImage(userId, "$user._id", "$user.profileImage", "$user.isProfileImageSafe"),
		}}},
	}

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)

	var comments []*model.Comment
	if err = cursor.All(ctx, &comments); err != nil {
		return nil, err
	}
	return comments, nil
}

func (r *CommentRepository) updateReactionCount(ctx context.Context, id string, field string, value int) (*model.Comment, error) {
	var comment model.Comment
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(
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

func (r *CommentRepository) IncrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	return r.updateReactionCount(ctx, id, "likes", 1)
}

func (r *CommentRepository) IncrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	return r.updateReactionCount(ctx, id, "dislikes", 1)
}

func (r *CommentRepository) DecrementLikes(ctx context.Context, id string) (*model.Comment, error) {
	return r.updateReactionCount(ctx, id, "likes", -1)
}

func (r *CommentRepository) DecrementDislikes(ctx context.Context, id string) (*model.Comment, error) {
	return r.updateReactionCount(ctx, id, "dislikes", -1)
}
