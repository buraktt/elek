package model

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Participant struct {
	UserID       string     `bson:"userId" json:"userId"`
	Name         string     `bson:"name" json:"name"`
	LastViewedAt *time.Time `bson:"lastViewedAt,omitempty" json:"lastViewedAt,omitempty"`
	ProfileImage *string    `bson:"profileImage,omitempty" json:"profileImage,omitempty"`
	Age          int        `bson:"age,omitempty" json:"age,omitempty"`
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
	ID             string    `bson:"_id,omitempty" json:"id"`
	ChatID         string    `bson:"chatId" json:"chatId"`
	SenderID       string    `bson:"senderId" json:"senderId"`
	Content        string    `bson:"content" json:"content"`
	CreatedAt      time.Time `bson:"createdAt" json:"createdAt"`
	ReplyTo        *string   `bson:"replyTo,omitempty" json:"replyTo,omitempty"`
	ReplyToMessage *Message  `bson:"replyToMessage,omitempty" json:"replyToMessage,omitempty"`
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
