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

type FollowedItem struct {
	ID   string `json:"_id"`
	User struct {
		ID           string `json:"_id"`
		Name         string `json:"name"`
		ProfileImage string `json:"profileImage"`
		Age          int    `json:"age"`
	} `json:"user"`
}

type FollowedUser struct {
	ID           string `json:"_id"`
	Name         string `json:"name"`
	ProfileImage string `json:"profileImage"`
	Age          int    `json:"age"`
}
