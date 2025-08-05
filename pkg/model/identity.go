package model

import "time"

type Provider string

const (
	Email Provider = "email"
)

type Identity struct {
	ID        string    `bson:"_id,omitempty"`
	Provider  Provider  `bson:"provider"`
	Identity  string    `bson:"identity"`
	User      string    `bson:"user"`
	Password  string    `bson:"password"`
	CreatedAt time.Time `bson:"createdAt"`
	UpdatedAt time.Time `bson:"updatedAt"`
}

type RefreshTokenPayload struct {
	UserAgent string `bson:"userAgent"`
}

type RefreshToken struct {
	ID        string              `bson:"_id,omitempty"`
	UserID    string              `bson:"user"`
	Payload   RefreshTokenPayload `bson:"payload"`
	CreatedAt time.Time           `bson:"createdAt"`
}
