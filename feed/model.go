package feed

import "time"

type FeedItem struct {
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

