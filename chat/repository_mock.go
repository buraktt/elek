package chat

import "elek/api/pkg/model"

import (
	"context"
	"time"
)

type RepositoryMock struct{}

func (r *RepositoryMock) CreateChat(ctx context.Context, chat *model.Chat) error {
	return nil
}

func (r *RepositoryMock) GetChat(ctx context.Context, id string, userID string) (*model.Chat, error) {
	var profileImage = "test_image"
	var lastViewed = time.Now()

	return &model.Chat{
		ID: id,
		Participants: []model.Participant{
			{
				UserID:       "user1",
				LastViewedAt: &lastViewed,
			},
			{
				UserID:       "user2",
				ProfileImage: &profileImage,
			},
		},
	}, nil
}

func (r *RepositoryMock) GetMessages(ctx context.Context, chatID string, before *string) ([]model.Message, error) {
	return []model.Message{}, nil
}

func (r *RepositoryMock) GetChats(ctx context.Context, userID string, before *string) ([]model.Chat, error) {
	var profileImage = "test_image"
	var lastViewed = time.Now()

	return []model.Chat{
		{
			ID: "chat1",
			Participants: []model.Participant{
				{
					UserID:       "user1",
					LastViewedAt: &lastViewed,
				},
				{
					UserID:       "user2",
					ProfileImage: &profileImage,
				},
			},
		},
	}, nil
}

func (r *RepositoryMock) UpdateLastViewedAt(ctx context.Context, chatID string, userID string) error {
	return nil
}

func (r *RepositoryMock) CreateMessage(ctx context.Context, message *model.Message) error {
	return nil
}
