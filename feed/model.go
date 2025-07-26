package feed

import "time"

type FeedItemDB struct {
	ID        string    `bson:"_id"`
	Type      string    `bson:"type"`
	Entities  []string  `bson:"entities"`
	Users     []string  `bson:"users"`
	CreatedAt time.Time `bson:"createdAt"`
	Question  *string   `bson:"question,omitempty"`
	Choice    *string   `bson:"choice,omitempty"`
}

type FeedItemResponse struct {
	ID        string         `json:"id"`
	Type      string         `json:"type"`
	Entities  []string       `json:"entities"`
	Users     []FeedUser     `json:"users"`
	CreatedAt time.Time      `json:"createdAt"`
	Question  *string        `json:"question,omitempty"`
	Choice    *string        `json:"choice,omitempty"`
	Data      map[string]any `json:"data,omitempty"`
}

type FeedUser struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	ProfileImage string `json:"profileImage"`
	Age          int    `json:"age"`
}

