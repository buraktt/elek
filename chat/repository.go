package chat

import (
	"context"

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
	err := r.db.Collection("chats").FindOne(ctx, bson.M{"_id": id, "participants": userID}).Decode(&chat)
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

func (r *Repository) CreateMessage(ctx context.Context, message *Message) error {
	message.BeforeCreate()
	_, err := r.db.Collection("messages").InsertOne(ctx, message)
	return err
}
