package model

import "time"

type FeedItemDB struct {
	ID        string         `bson:"_id"`
	Type      string         `bson:"type"`
	Entities  []string       `bson:"entities"`
	Users     []string       `bson:"users"`
	CreatedAt time.Time      `bson:"createdAt"`
	Question  *string        `bson:"question,omitempty"`
	Choice    *string        `bson:"choice,omitempty"`
	Comment   *string        `bson:"comment,omitempty"`
	Meta      map[string]any `bson:"meta,omitempty"`
}

type FeedItemResponse struct {
	ID        string         `json:"id" bson:"_id"`
	Type      string         `json:"type"`
	Users     []FeedUser     `json:"users"`
	CreatedAt time.Time      `json:"createdAt"`
	Question  *string        `json:"question,omitempty"`
	Choice    *string        `json:"choice,omitempty"`
	Comment   *string        `json:"comment,omitempty"`
	Data      map[string]any `json:"data,omitempty"`
	Meta      map[string]any `json:"meta,omitempty"`
}

type FeedUser struct {
	ID           string `json:"id" bson:"_id"`
	Name         string `json:"name" bson:"name"`
	ProfileImage string `json:"profileImage,omitempty" bson:"profileImage"`
	Age          int    `json:"age" bson:"age"`
}
