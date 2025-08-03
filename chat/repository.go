package chat

import "elek/api/pkg/model"

import (
	"context"
	"os"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type ChatRepository interface {
	CreateChat(ctx context.Context, chat *model.Chat) error
	GetChat(ctx context.Context, id string, userID string) (*model.Chat, error)
	GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error)
	GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error)
	UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error
	CreateMessage(ctx context.Context, message *model.Message) error
}

type chatRepository struct {
	db *mongo.Database
}

func NewRepository(db *mongo.Database) ChatRepository {
	return &chatRepository{
		db: db,
	}
}

func (r *chatRepository) CreateChat(ctx context.Context, chat *model.Chat) error {
	chat.BeforeCreate()
	_, err := r.db.Collection("chats").InsertOne(ctx, chat)
	return err
}

func (r *chatRepository) GetChat(ctx context.Context, id string, userID string) (*model.Chat, error) {
	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: bson.M{"_id": id, "participants.userId": userID}}},
		{{Key: "$lookup", Value: bson.M{
			"from":         "messages",
			"localField":   "lastMessageId",
			"foreignField": "_id",
			"as":           "lastMessage",
		}}},
		{{Key: "$unwind", Value: bson.M{"path": "$lastMessage", "preserveNullAndEmptyArrays": true}}},
		{{Key: "$addFields", Value: bson.M{
			"lastMessageContent": "$lastMessage.content",
		}}},
		{{Key: "$unwind", Value: "$participants"}},
		{{Key: "$lookup", Value: bson.M{
			"from":         "users",
			"localField":   "participants.userId",
			"foreignField": "_id",
			"as":           "userDetails",
		}}},
		{{Key: "$unwind", Value: "$userDetails"}},
		{{Key: "$addFields", Value: bson.M{
			"participants.name": "$userDetails.name",
			"participants.profileImage": bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$eq": []any{"$participants.userId", userID},
					},
					"then": "$userDetails.profileImage",
					"else": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$and": []bson.M{
									{"$ne": []any{"$participants.userId", userID}},
									{"$eq": []any{"$userDetails.isProfileImageSafe", true}},
								},
							},
							"then": "$userDetails.profileImage",
							"else": nil,
						},
					},
				},
			},
		}}},
		{{Key: "$group", Value: bson.M{
			"_id":                "$_id",
			"participants":       bson.M{"$push": "$participants"},
			"createdAt":          bson.M{"$first": "$createdAt"},
			"updatedAt":          bson.M{"$first": "$updatedAt"},
			"lastMessageId":      bson.M{"$first": "$lastMessageId"},
			"lastMessageContent": bson.M{"$first": "$lastMessageContent"},
		}}},
	}

	cursor, err := r.db.Collection("chats").Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var chats []model.Chat
	if err = cursor.All(ctx, &chats); err != nil {
		return nil, err
	}

	if len(chats) == 0 {
		return nil, mongo.ErrNoDocuments
	}

	chat := chats[0]

	return &chat, nil
}

func (r *chatRepository) GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error) {
	var messages []model.Message

	filter := bson.M{"chatId": chatID}
	if before != nil {
		filter["_id"] = bson.M{"$lt": *before}
	}

	opts := options.Find().SetSort(bson.M{"createdAt": -1}).SetLimit(20)

	cursor, err := r.db.Collection("messages").Find(ctx, filter, opts)
	if err != nil {
		return nil, err
	}
	if err = cursor.All(ctx, &messages); err != nil {
		return nil, err
	}
	return messages, nil
}

func (r *chatRepository) GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error) {
	matchStage := bson.M{"participants.userId": userID}
	if before != nil {
		matchStage["_id"] = bson.M{"$lt": before}
	}

	pipeline := mongo.Pipeline{
		{{Key: "$match", Value: matchStage}},
		{{Key: "$sort", Value: bson.M{"updatedAt": -1}}},
		{{Key: "$limit", Value: 20}},
		{{Key: "$lookup", Value: bson.M{
			"from":         "messages",
			"localField":   "lastMessageId",
			"foreignField": "_id",
			"as":           "lastMessage",
		}}},
		{{Key: "$unwind", Value: bson.M{"path": "$lastMessage", "preserveNullAndEmptyArrays": true}}},
		{{Key: "$addFields", Value: bson.M{
			"lastMessageContent": "$lastMessage.content",
		}}},
		{{Key: "$unwind", Value: "$participants"}},
		{{Key: "$lookup", Value: bson.M{
			"from":         "users",
			"localField":   "participants.userId",
			"foreignField": "_id",
			"as":           "userDetails",
		}}},
		{{Key: "$unwind", Value: "$userDetails"}},
		{{Key: "$addFields", Value: bson.M{
			"participants.name": "$userDetails.name",
			"participants.profileImage": bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$eq": []any{"$participants.userId", userID},
					},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$userDetails.profileImage"}},
					"else": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$and": []bson.M{
									{"$ne": []any{"$participants.userId", userID}},
									{"$eq": []any{"$userDetails.isProfileImageSafe", true}},
								},
							},
							"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$userDetails.profileImage"}},
							"else": nil,
						},
					},
				},
			}}}},
		{{Key: "$group", Value: bson.M{
			"_id":                "$_id",
			"participants":       bson.M{"$push": "$participants"},
			"createdAt":          bson.M{"$first": "$createdAt"},
			"updatedAt":          bson.M{"$first": "$updatedAt"},
			"lastMessageId":      bson.M{"$first": "$lastMessageId"},
			"lastMessageContent": bson.M{"$first": "$lastMessageContent"},
		}}},
		{{Key: "$sort", Value: bson.M{"updatedAt": -1}}},
	}

	cursor, err := r.db.Collection("chats").Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var chats []model.Chat
	if err = cursor.All(ctx, &chats); err != nil {
		return nil, err
	}

	return chats, nil
}

func (r *chatRepository) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	_, err := r.db.Collection("chats").UpdateOne(
		ctx,
		bson.M{"_id": chatID, "participants.userId": userID},
		bson.M{"$set": bson.M{"participants.$.lastViewedAt": time.Now()}},
	)
	return err
}

func (r *chatRepository) CreateMessage(ctx context.Context, message *model.Message) error {
	message.BeforeCreate()
	_, err := r.db.Collection("messages").InsertOne(ctx, message)
	if err != nil {
		return err
	}

	_, err = r.db.Collection("chats").UpdateOne(
		ctx,
		bson.M{"_id": message.ChatID},
		bson.M{"$set": bson.M{"lastMessageId": message.ID, "updatedAt": message.CreatedAt}},
	)
	return err
}
