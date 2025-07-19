package chat

import (
	"context"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
)

func TestGetChat_Service(t *testing.T) {
	mockRepo := NewMockRepository().(*MockRepository)
	s := NewService(mockRepo)

	userID := "user1"
	chatID := "chat1"

	expectedChat := &Chat{
		ID: chatID,
		Participants: []Participant{
			{UserID: userID, Name: "User One", LastViewedAt: &time.Time{}},
			{UserID: "user2", Name: "User Two", LastViewedAt: nil},
		},
		LastMessageContent: "Hello",
	}

	mockRepo.On("GetChat", mock.Anything, chatID, userID).Return(expectedChat, nil)

	chat, err := s.GetChat(context.Background(), chatID, userID)

	assert.NoError(t, err)
	assert.Equal(t, expectedChat, chat)
	mockRepo.AssertExpectations(t)
}
