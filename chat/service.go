package chat

import (
	"context"
	"os"
	"time"
)

type Service interface {
	CreateChat(ctx context.Context, participantIDs []string) (*Chat, error)
	GetChat(ctx context.Context, id string, userID string) (*Chat, error)
	GetChats(ctx context.Context, userID string, before *string) ([]Chat, error)
	GetMessages(ctx context.Context, chatID string, before *string) ([]Message, error)
	CreateMessage(ctx context.Context, chatID, senderID, content string) (*Message, error)
	UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error
}

type RepositoryInterface interface {
	CreateChat(ctx context.Context, chat *Chat) error
	GetChat(ctx context.Context, id string, userID string) (*Chat, error)
	GetMessages(ctx context.Context, chatID string, before *string) ([]Message, error)
	GetChats(ctx context.Context, userID string, before *string) ([]Chat, error)
	UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error
	CreateMessage(ctx context.Context, message *Message) error
}

type service struct {
	repo RepositoryInterface
}

func NewService(repo RepositoryInterface) Service {
	return &service{
		repo: repo,
	}
}

func (s *service) CreateChat(ctx context.Context, participantIDs []string) (*Chat, error) {
	var participants []Participant
	currentUserID, _ := ctx.Value("userId").(string)

	for _, pID := range participantIDs {
		var lastViewedAt *time.Time
		if pID == currentUserID {
			now := time.Now()
			lastViewedAt = &now
		}
		participants = append(participants, Participant{
			UserID:       pID,
			LastViewedAt: lastViewedAt,
		})
	}

	chat := &Chat{
		Participants: participants,
	}
	err := s.repo.CreateChat(ctx, chat)
	if err != nil {
		return nil, err
	}
	return chat, nil
}

func (s *service) GetChat(ctx context.Context, id string, userID string) (*Chat, error) {
	chat, err := s.repo.GetChat(ctx, id, userID)
	for j, p := range chat.Participants {
		if p.UserID != userID {
			if chat.Participants[j].ProfileImage != nil {
				url := os.Getenv("S3_PUBLIC_URL") + "/" + *chat.Participants[j].ProfileImage
				chat.Participants[j].ProfileImage = &url
			}
			chat.Participants[j].LastViewedAt = nil
		} else {
			if chat.Participants[j].ProfileImage != nil {
				url := os.Getenv("S3_PUBLIC_URL") + "/" + *chat.Participants[j].ProfileImage
				chat.Participants[j].ProfileImage = &url
			}
		}
	}
	return chat, err
}

func (s *service) GetChats(ctx context.Context, userID string, before *string) ([]Chat, error) {
	chats, err := s.repo.GetChats(ctx, userID, before)
	if err != nil {
		return nil, err
	}
	for i, chat := range chats {
		for j, p := range chat.Participants {
			if p.UserID != userID {
				if chats[i].Participants[j].ProfileImage != nil && *chats[i].Participants[j].ProfileImage != "" {
					url := os.Getenv("S3_PUBLIC_URL") + "/" + *chats[i].Participants[j].ProfileImage
					chats[i].Participants[j].ProfileImage = &url
				} else {
					chats[i].Participants[j].ProfileImage = nil
				}
				chats[i].Participants[j].LastViewedAt = nil
			} else {
				if chats[i].Participants[j].ProfileImage != nil && *chats[i].Participants[j].ProfileImage != "" {
					url := os.Getenv("S3_PUBLIC_URL") + "/" + *chats[i].Participants[j].ProfileImage
					chats[i].Participants[j].ProfileImage = &url
				}
			}
		}
	}

	return chats, nil
}

func (s *service) GetMessages(ctx context.Context, chatID string, before *string) ([]Message, error) {
	return s.repo.GetMessages(ctx, chatID, before)
}

func (s *service) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	return s.repo.UpdateLastViewedAt(ctx, chatID, userID)
}

func (s *service) CreateMessage(ctx context.Context, chatID, senderID, content string) (*Message, error) {
	message := &Message{
		ChatID:   chatID,
		SenderID: senderID,
		Content:  content,
	}
	err := s.repo.CreateMessage(ctx, message)
	if err != nil {
		return nil, err
	}
	return message, nil
}
