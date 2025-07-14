package vote

import "time"

type Vote struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	User      string    `bson:"user" json:"user"`
	Category  string    `bson:"category" json:"category"`
	Question  string    `bson:"question" json:"question"`
	Choice    string    `bson:"choice,omitempty" json:"choice,omitempty"`
	CreatedAt time.Time `bson:"createdAt" json:"createdAt"`
	QuestionLabel string `bson:"questionLabel,omitempty" json:"questionLabel,omitempty"`
}

type SaveVoteRequest struct {
	QuestionId string `json:"questionId"`
	CategoryId string `json:"categoryId"`
	ChoiceId   string `json:"choiceId,omitempty"`
}
