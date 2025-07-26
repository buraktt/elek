package feed

import "time"

type FeedItem struct {
	ID        string         `json:"id"`
	Type      string         `json:"type"`
	Entities  []string       `json:"entities"`
	Users     []FeedUser     `json:"users"`
	Vote      *FeedVote      `json:"vote,omitempty"`
	Comment   *FeedComment   `json:"comment,omitempty"`
	CreatedAt time.Time      `json:"createdAt"`
	Data      map[string]any `json:"data"`
}

type FeedUser struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	ProfileImage string `json:"profileImage"`
	Age          int    `json:"age"`
}

type FeedVote struct {
	ID       string `json:"id"`
	Category string `json:"category"`
	Question string `json:"question"`
	Choice   string `json:"choice"`
}

type FeedComment struct {
	ID      string `json:"id"`
	Content string `json:"content"`
}
