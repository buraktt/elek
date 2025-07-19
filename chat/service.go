package chat

import "context"

type Service struct {
	repo *Repository
}

func NewService(repo *Repository) *Service {
	return &Service{
		repo: repo,
	}
}

func (s *Service) CreateChat(ctx context.Context, participants []string) (*Chat, error) {
	chat := &Chat{
		Participants: participants,
	}
	err := s.repo.CreateChat(ctx, chat)
	if err != nil {
		return nil, err
	}
	return chat, nil
}

func (s *Service) GetChat(ctx context.Context, id string) (*Chat, error) {
	return s.repo.GetChat(ctx, id)
}

func (s *Service) GetMessages(ctx context.Context, chatID string) ([]Message, error) {
	return s.repo.GetMessages(ctx, chatID)
}

func (s *Service) CreateMessage(ctx context.Context, chatID, senderID, content string) (*Message, error) {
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
