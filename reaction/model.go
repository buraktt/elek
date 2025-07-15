package reaction

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Type string

const (
	TypeQuestion Type = "question"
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

func (r *Reaction) BeforeCreate() {
	r.ID = ksuid.New().String()
	r.CreatedAt = time.Now()
}
