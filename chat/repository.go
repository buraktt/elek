package chat

import (
	"context"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository struct {
	db *mongo.Database
}

func NewRepository(db *mongo.Database) *Repository {
	return &Repository{
		db: db,
	}
}

func (r *Repository) CreateChat(ctx context.Context, chat *Chat) error {
	chat.BeforeCreate()
	_, err := r.db.Collection("chats").InsertOne(ctx, chat)
	return err
}

func (r *Repository) GetChat(ctx context.Context, id string, userID string) (*Chat, error) {
	var chat Chat
	err := r.db.Collection("chats").FindOne(ctx, bson.M{"_id": id, "participants.userId": userID}).Decode(&chat)
	if err != nil {
		return nil, err
	}
	return &chat, nil
}

func (r *Repository) GetMessages(ctx context.Context, chatID string) ([]Message, error) {
	var messages []Message
	cursor, err := r.db.Collection("messages").Find(ctx, bson.M{"chatId": chatID})
	if err != nil {
		return nil, err
	}
	if err = cursor.All(ctx, &messages); err != nil {
		return nil, err
	}
	return messages, nil
}

func (r *Repository) GetChats(ctx context.Context, userID string) ([]Chat, error) {
	pipeline := mongo.Pipeline{
		{{"$match", bson.M{"participants.userId": userID}}},
		{{"$sort", bson.M{"updatedAt": -1}}},
		{{"$lookup", bson.M{
			"from":         "messages",
			"localField":   "lastMessageId",
			"foreignField": "_id",
			"as":           "lastMessage",
		}}},
		{{"$unwind", bson.M{"path": "$lastMessage", "preserveNullAndEmptyArrays": true}}},
	}

	cursor, err := r.db.Collection("chats").Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var chats []Chat
	if err = cursor.All(ctx, &chats); err != nil {
		return nil, err
	}

	return chats, nil
}

func (r *Repository) UpdateLastViewed(ctx context.Context, chatID string, userID string) error {
	_, err := r.db.Collection("chats").UpdateOne(
		ctx,
		bson.M{"_id": chatID, "participants.userId": userID},
		bson.M{"$set": bson.M{"participants.$.lastViewed": time.Now()}},
	)
	return err
}

func (r *Repository) CreateMessage(ctx context.Context, message *Message) error {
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
