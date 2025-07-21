package chat

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestGetChat_Service(t *testing.T) {
	s := NewService(&RepositoryMock{})

	userID := "user1"
	chatID := "chat1"

	chat, err := s.GetChat(context.Background(), chatID, userID)

	assert.NoError(t, err)
	assert.Equal(t, chatID, chat.ID)
	assert.Len(t, chat.Participants, 2)

	p1 := chat.Participants[0]
	p2 := chat.Participants[1]

	assert.Equal(t, "user1", p1.UserID)
	assert.NotNil(t, p1.LastViewedAt)

	assert.Equal(t, "user2", p2.UserID)
	assert.Nil(t, p2.LastViewedAt)
	assert.Equal(t, "test_image", *p2.ProfileImage)
}

func TestGetChats_Service(t *testing.T) {
	s := NewService(&RepositoryMock{})

	userID := "user1"

	chats, err := s.GetChats(context.Background(), userID, nil)

	assert.NoError(t, err)
	assert.Len(t, chats, 1)

	chat := chats[0]
	assert.Len(t, chat.Participants, 2)

	p1 := chat.Participants[0]
	p2 := chat.Participants[1]

	assert.Equal(t, "user1", p1.UserID)
	assert.NotNil(t, p1.LastViewedAt)

	assert.Equal(t, "user2", p2.UserID)
	assert.Nil(t, p2.LastViewedAt)
	assert.Equal(t, "test_image", *p2.ProfileImage)
}
