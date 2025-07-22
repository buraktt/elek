package comment

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Type string

const (
	QuestionType Type = "question"
	CommentType  Type = "comment"
	UserType     Type = "user"
)

type Comment struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	Type      Type      `bson:"type" json:"type"`
	Parent    string    `bson:"parent" json:"parent"`
	Text         string    `bson:"text" json:"text"`
	Choice       string    `bson:"choice,omitempty" json:"choice,omitempty"`
	CreatedBy    string    `bson:"createdBy" json:"createdBy"`
	Name         string    `bson:"name,omitempty" json:"name,omitempty"`
	ProfileImage *string   `bson:"profileImage,omitempty" json:"profileImage,omitempty"`
	Likes        int       `bson:"likes" json:"likes"`
	Dislikes     int       `bson:"dislikes" json:"dislikes"`
	CreatedAt    time.Time `bson:"createdAt" json:"createdAt"`
	Comments     int       `bson:"comments" json:"comments"`
}

func (c *Comment) BeforeCreate() {
	c.ID = ksuid.New().String()
	c.CreatedAt = time.Now()
}
