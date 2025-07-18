package reaction

import (
	"time"
)

type Type string

const (
	TypeQuestion Type = "question"
	TypeUser     Type = "user"
	TypeComment  Type = "comment"
)

type ReactionEnum string

const (
	ReactionLike    ReactionEnum = "like"
	ReactionDislike ReactionEnum = "dislike"
)

type Reaction struct {
	ID        string       `bson:"_id,omitempty" json:"id"`
	User      string       `bson:"user" json:"user"`
	Type      Type         `bson:"type" json:"type"`
	Parent    string       `bson:"parent" json:"parent"`
	Reaction  ReactionEnum `bson:"reaction" json:"reaction"`
	CreatedAt time.Time    `bson:"createdAt" json:"createdAt"`
}

type ReactionResponse struct {
	Parent   string `json:"parent"`
	Likes    int    `json:"likes"`
	Dislikes int    `json:"dislikes"`
}
