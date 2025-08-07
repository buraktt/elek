package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"os"
	"time"
)

type ChatServiceInterface interface {
	SetSvc(svc ServiceInterface)
	CreateChat(ctx context.Context, withID string, message string) (*model.Chat, error)
	GetChat(ctx context.Context, id string, userID string) (*model.Chat, error)
	GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error)
	GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error)
	CreateMessage(ctx context.Context, chatID, senderID, content string) (*model.Message, error)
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
	currentUserID, _ := ctx.Value("userId").(string)

	// check if blocked
	isBlocked, err := s.svc.BlockedUser().IsBlocked(currentUserID, withID)
	if err != nil {
		return nil, err
	}
	if isBlocked {
		return nil, &model.ErrBlocked{}
	}

	isBlocked, err = s.svc.BlockedUser().IsBlocked(withID, currentUserID)
	if err != nil {
		return nil, err
	}
	if isBlocked {
		return nil, &model.ErrBlocked{}
	}

	// check if chat already exists
	chat, err := s.data.Chat().GetByParticipants(ctx, []string{currentUserID, withID})
	if err != nil {
		return nil, err
	}

	if chat != nil {
		_, err := s.CreateMessage(ctx, chat.ID, currentUserID, message)
		if err != nil {
			return nil, err
		}
		return chat, nil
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

	_, err = s.CreateMessage(ctx, newChat.ID, currentUserID, message)
	if err != nil {
		// Here we might want to delete the chat we just created
		return nil, err
	}

	return newChat, nil
}

func (s *ChatService) GetChat(ctx context.Context, id string, userID string) (*model.Chat, error) {
	chat, err := s.data.Chat().GetChat(ctx, id, userID)
	s3Url := os.Getenv("S3_PUBLIC_URL")
	for j, p := range chat.Participants {
		if p.UserID != userID {
			chat.Participants[j].LastViewedAt = nil
		}
		if chat.Participants[j].ProfileImage != nil {
			url := ""
			if s3Url != "" {
				url = s3Url + "/" + *chat.Participants[j].ProfileImage
			} else {
				url = *chat.Participants[j].ProfileImage
			}
			chat.Participants[j].ProfileImage = &url
		}
	}
	return chat, err
}

func (s *ChatService) GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error) {
	chats, err := s.data.Chat().GetChats(ctx, userID, before)
	if err != nil {
		return nil, err
	}
	s3Url := os.Getenv("S3_PUBLIC_URL")
	for i, chat := range chats {
		for j, p := range chat.Participants {
			if p.UserID != userID {
				chats[i].Participants[j].LastViewedAt = nil
			}
			if chats[i].Participants[j].ProfileImage != nil && *chats[i].Participants[j].ProfileImage != "" {
				url := ""
				if s3Url != "" {
					url = s3Url + "/" + *chats[i].Participants[j].ProfileImage
				} else {
					url = *chats[i].Participants[j].ProfileImage
				}
				chats[i].Participants[j].ProfileImage = &url
			}
		}
	}

	return chats, nil
}

func (s *ChatService) GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error) {
	return s.data.Chat().GetMessages(ctx, chatID, before)
}

func (s *ChatService) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	return s.data.Chat().UpdateLastViewedAt(ctx, chatID, userID)
}

func (s *ChatService) CreateMessage(ctx context.Context, chatID, senderID, content string) (*model.Message, error) {
	message := &model.Message{
		ChatID:   chatID,
		SenderID: senderID,
		Content:  content,
	}
	err := s.data.Chat().CreateMessage(ctx, message)
	if err != nil {
		return nil, err
	}
	return message, nil
}
