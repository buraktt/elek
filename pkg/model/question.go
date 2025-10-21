package model

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Question struct {
	ID          string     `bson:"_id,omitempty" json:"id"`
	IsActive    bool       `bson:"isActive" json:"isActive"`
	Text        string     `bson:"text" json:"text"`
	Choices     []Choice   `bson:"choices" json:"choices"`
	Category    string     `bson:"category" json:"category"`
	Votes       int        `bson:"votes" json:"votes"`
	Skips       int        `bson:"skips" json:"skips"`
	Likes       int        `bson:"likes" json:"likes"`
	Dislikes    int        `bson:"dislikes" json:"dislikes"`
	Comments    int        `bson:"comments" json:"comments"`
	CreatedAt   time.Time  `bson:"createdAt" json:"createdAt"`
	CreatedBy   string     `bson:"createdBy" json:"createdBy"`
	UpdatedAt   time.Time  `bson:"updatedAt" json:"updatedAt"`
	UpdatedBy   *string    `bson:"updatedBy,omitempty" json:"updatedBy,omitempty"`
	ApprovedAt  *time.Time `bson:"approvedAt,omitempty" json:"approvedAt,omitempty"`
	ApprovedBy  *string    `bson:"approvedBy,omitempty" json:"approvedBy,omitempty"`
	Sentence    *string    `bson:"sentence,omitempty" json:"sentence,omitempty"`
	TargetLabel string     `bson:"targetLabel,omitempty" json:"-"`
}

type Choice struct {
	ID    string `bson:"_id,omitempty" json:"id"`
	Text  string `bson:"text" json:"text"`
	Votes int    `bson:"votes" json:"votes"`
	Label string `bson:"label,omitempty" json:"-"`
}

func (q *Question) BeforeCreate() {
	q.ID = ksuid.New().String()
	q.CreatedAt = time.Now()
	q.UpdatedAt = time.Now()
}

func (c *Choice) BeforeCreate() {
	c.ID = ksuid.New().String()
}

type NextQuestion struct {
	ID       string               `json:"id"`
	Text     string               `json:"text"`
	Choices  []NextQuestionChoice `json:"choices"`
	Category string               `json:"category"`
}

type NextQuestionChoice struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

type MyQuestion struct {
	ID                    string    `bson:"_id" json:"id"`
	Text                  string    `bson:"text" json:"text"`
	Category              string    `bson:"category" json:"category"`
	CreatedAt             time.Time `bson:"createdAt" json:"createdAt"`
	Choices               []Choice  `bson:"choices" json:"choices"`
	Votes                 int       `bson:"votes" json:"votes"`
	Likes                 int       `bson:"likes" json:"likes"`
	Dislikes              int       `bson:"dislikes" json:"dislikes"`
	Skips                 int       `bson:"skips" json:"skips"`
	Comments              int       `bson:"comments" json:"comments"`
	CreatedBy             string    `bson:"createdBy" json:"createdBy"`
	CreatedByName         string    `bson:"createdByName,omitempty" json:"createdByName,omitempty"`
	CreatedByProfileImage string    `bson:"createdByProfileImage,omitempty" json:"createdByProfileImage,omitempty"`
	Choice                string    `bson:"choice,omitempty" json:"choice,omitempty"`
	Reaction              string    `bson:"reaction,omitempty" json:"reaction,omitempty"`
	IsFollowing           bool      `bson:"isFollowing" json:"isFollowing"`
}
