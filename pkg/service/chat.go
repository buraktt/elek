package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"log"
	"time"
)

type ChatServiceInterface interface {
	SetSvc(svc ServiceInterface)
	CreateChat(ctx context.Context, withID string, message string) (*model.Chat, error)
	GetChat(ctx context.Context, id string, userID string) (*model.Chat, error)
	GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error)
	GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error)
	CreateMessage(ctx context.Context, chatID, senderID, content string, replyTo *string) (*model.Message, error)
	UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error
}

type ChatService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewChatService(data data.DataInterface) ChatServiceInterface {
	return &ChatService{
		data: data,
	}
}
func (s *ChatService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *ChatService) CreateChat(ctx context.Context, withID string, message string) (*model.Chat, error) {
	currentUserID, _ := ctx.Value(model.UserIDKey).(string)

	if withID == currentUserID {
		return nil, model.ErrCannotChatWithSelf
	}

	// check if blocked
	isBlocked, err := s.svc.BlockedUser().IsBlocked(ctx, currentUserID, withID)
	if err != nil {
		return nil, err
	}
	if isBlocked {
		return nil, model.ErrBlocked
	}

	isBlocked, err = s.svc.BlockedUser().IsBlocked(ctx, withID, currentUserID)
	if err != nil {
		return nil, err
	}
	if isBlocked {
		return nil, model.ErrBlocked
	}

	// check if chat already exists
	chat, err := s.data.Chat().GetByParticipants(ctx, []string{currentUserID, withID})
	if err != nil {
		return nil, err
	}

	if chat != nil {
		_, err := s.CreateMessage(ctx, chat.ID, currentUserID, message, nil)
		if err != nil {
			return nil, err
		}
		return chat, nil
	}

	// If chat doesn't exist, check similarity and the recipient's chatThreshold
	similarityResp, err := s.svc.Vote().GetSimilarity(ctx, currentUserID, withID)
	if err != nil {
		return nil, err
	}

	// Get the recipient user's settings
	recipient, err := s.svc.User().GetUserByID(ctx, withID)
	if err != nil {
		return nil, err
	}
	if recipient == nil {
		return nil, model.ErrUserNotFound
	}

	var similarityValue float64
	if similarityResp != nil {
		similarityValue = similarityResp.Similarity
	} else {
		similarityValue = 0
	}

	// similarity is stored as percentage (0-100). Compare against recipient's ChatThreshold.
	if similarityValue < float64(recipient.ChatThreshold) {
		return nil, model.ErrBlocked
	}

	now := time.Now()
	participants := []model.Participant{
		{
			UserID:       currentUserID,
			LastViewedAt: &now,
		},
		{
			UserID: withID,
		},
	}

	newChat := &model.Chat{
		Participants: participants,
	}
	err = s.data.Chat().CreateChat(ctx, newChat)
	if err != nil {
		return nil, err
	}

	_, err = s.CreateMessage(ctx, newChat.ID, currentUserID, message, nil)
	if err != nil {
		// Here we might want to delete the chat we just created
		return nil, err
	}

	return newChat, nil
}

func (s *ChatService) GetChat(ctx context.Context, id string, userID string) (*model.Chat, error) {
	return s.data.Chat().GetChat(ctx, id, userID)
}

func (s *ChatService) GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error) {
	return s.data.Chat().GetChats(ctx, userID, before)
}

func (s *ChatService) GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error) {
	return s.data.Chat().GetMessages(ctx, chatID, before)
}

func (s *ChatService) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	return s.data.Chat().UpdateLastViewedAt(ctx, chatID, userID)
}

func (s *ChatService) CreateMessage(ctx context.Context, chatID, senderID, content string, replyTo *string) (*model.Message, error) {
	message := &model.Message{
		ChatID:   chatID,
		SenderID: senderID,
		Content:  content,
		ReplyTo:  replyTo,
	}
	err := s.data.Chat().CreateMessage(ctx, message)
	if err != nil {
		return nil, err
	}

	// Publish notification task in a goroutine
	go func() {
		err := s.svc.Publisher().Publish(TaskSendChatNotification, map[string]any{
			"chatId":         chatID,
			"senderId":       senderID,
			"messageContent": content,
		})
		if err != nil {
			log.Printf("Failed to publish chat notification task: %v", err)
		}
	}()

	return message, nil
}
