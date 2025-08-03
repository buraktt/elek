package model

import "time"

type Vote struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	User      string    `bson:"user" json:"user"`
	Category  string    `bson:"category" json:"category"`
	Question  string    `bson:"question" json:"question"`
	Choice    string    `bson:"choice,omitempty" json:"choice,omitempty"`
	CreatedAt time.Time `bson:"createdAt" json:"createdAt"`
}

type SaveVoteRequest struct {
	QuestionId string `json:"questionId"`
	CategoryId string `json:"categoryId"`
	ChoiceId   string `json:"choiceId,omitempty"`
}

type MyVote struct {
	ID         string    `bson:"_id" json:"id"`
	Category   string    `bson:"category" json:"category"`
	QuestionId string    `bson:"questionId" json:"questionId"`
	ChoiceId   string    `bson:"choiceId,omitempty" json:"choiceId,omitempty"`
	CreatedAt  time.Time `bson:"createdAt" json:"createdAt"`
	Question   string    `bson:"question,omitempty" json:"question,omitempty"`
	Choice     string    `bson:"choice,omitempty" json:"choice,omitempty"`
}

type Voter struct {
	Name         string `bson:"name" json:"name"`
	ProfileImage string `bson:"profileImage" json:"profileImage"`
	Age          int    `bson:"age" json:"age"`
}

type VoteWithVoter struct {
	ID           string `bson:"_id" json:"id"`
	Name         string `bson:"name" json:"name"`
	ProfileImage string `bson:"profileImage" json:"profileImage"`
	Age          int    `bson:"age" json:"age"`
}

type GetVotersUser struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	ProfileImage string `json:"profileImage"`
	Age          int    `json:"age"`
}

type SimilarityResponse struct {
	Similarity float64 `json:"similarity,omitempty"`
}
