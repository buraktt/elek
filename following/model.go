package following

import "time"

type FollowingType string

const (
	FollowingTypeUser     FollowingType = "user"
	FollowingTypeQuestion FollowingType = "question"
)

type Following struct {
	ID        string        `bson:"_id,omitempty" json:"id"`
	User      string        `bson:"user" json:"user"`
	Type      FollowingType `bson:"type" json:"type"`
	Parent    string        `bson:"parent" json:"parent"`
	CreatedAt time.Time     `bson:"createdAt" json:"createdAt"`
}

type FollowRequest struct {
	Type   FollowingType `json:"type"`
	Parent string        `json:"parent"`
}

type FollowedQuestion struct {
	ID         string `bson:"_id" json:"id"`
	QuestionId string `bson:"questionId" json:"questionId"`
	Label      string `bson:"label" json:"label"`
}

type FollowedUser struct {
	ID           string `bson:"_id" json:"id"`
	UserId       string `bson:"userId" json:"userId"`
	Name         string `bson:"name" json:"name"`
	ProfileImage string `bson:"profileImage" json:"profileImage"`
	Age          int    `bson:"age" json:"age"`
}
