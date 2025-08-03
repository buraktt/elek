package model

type UserVote struct {
	Question string
	Choice   string
}

type SimilarUser struct {
	UserID string
	Score  float32
}
