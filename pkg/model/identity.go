package model

import "time"

type Provider string

const (
	Email  Provider = "email"
	Google Provider = "google"
	Apple  Provider = "apple"
)

type Identity struct {
	ID        string                 `bson:"_id,omitempty"`
	Provider  Provider               `bson:"provider"`
	Identity  string                 `bson:"identity"`
	User      string                 `bson:"user"`
	Password  string                 `bson:"password"`
	Data      map[string]interface{} `bson:"data,omitempty"`
	CreatedAt time.Time              `bson:"createdAt"`
	UpdatedAt time.Time              `bson:"updatedAt"`
}

type RefreshToken struct {
	ID        string    `bson:"_id,omitempty"`
	UserID    string    `bson:"user"`
	UserAgent string    `bson:"userAgent"`
	CreatedAt time.Time `bson:"createdAt"`
}
