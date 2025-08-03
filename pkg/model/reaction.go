package model

import (
	"time"
)

type ReactionType string

const (
	ReactionTypeQuestion ReactionType = "question"
	ReactionTypeUser     ReactionType = "user"
	ReactionTypeComment  ReactionType = "comment"
)

type ReactionEnum string

const (
	ReactionLike    ReactionEnum = "like"
	ReactionDislike ReactionEnum = "dislike"
)

type Reaction struct {
	ID        string       `bson:"_id,omitempty" json:"id"`
	User      string       `bson:"user" json:"user"`
	Type      ReactionType `bson:"type" json:"type"`
	Parent    string       `bson:"parent" json:"parent"`
	Reaction  ReactionEnum `bson:"reaction" json:"reaction"`
	CreatedAt time.Time    `bson:"createdAt" json:"createdAt"`
}

type ReactionResponse struct {
	Parent   string `json:"parent"`
	Likes    int    `json:"likes"`
	Dislikes int    `json:"dislikes"`
}
