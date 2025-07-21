package chat

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Participant struct {
	UserID         string     `bson:"userId" json:"userId"`
	Name           string     `bson:"name" json:"name"`
	LastViewedAt   *time.Time `bson:"lastViewedAt,omitempty" json:"lastViewedAt,omitempty"`
	ProfileImage   *string    `bson:"profileImage,omitempty" json:"profileImage,omitempty"`
	IsImageSafe    *bool      `bson:"isProfileImageSafe,omitempty" json:"-"`
	IsProfileImage *bool      `bson:"isProfileImage,omitempty" json:"-"`
}

type Chat struct {
	ID                 string        `bson:"_id,omitempty" json:"id"`
	Participants       []Participant `bson:"participants" json:"participants"`
	CreatedAt          time.Time     `bson:"createdAt" json:"createdAt"`
	UpdatedAt          time.Time     `bson:"updatedAt" json:"updatedAt"`
	LastMessageID      *string       `bson:"lastMessageId,omitempty" json:"lastMessageId,omitempty"`
	LastMessageContent string        `bson:"lastMessageContent,omitempty" json:"lastMessageContent,omitempty"`
}

type Message struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	ChatID    string    `bson:"chatId" json:"chatId"`
	SenderID  string    `bson:"senderId" json:"senderId"`
	Content   string    `bson:"content" json:"content"`
	CreatedAt time.Time `bson:"createdAt" json:"createdAt"`
}

func (c *Chat) BeforeCreate() {
	c.ID = ksuid.New().String()
	c.CreatedAt = time.Now()
	c.UpdatedAt = time.Now()
}

func (m *Message) BeforeCreate() {
	m.ID = ksuid.New().String()
	m.CreatedAt = time.Now()
}
