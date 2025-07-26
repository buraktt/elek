package following

import "go.mongodb.org/mongo-driver/bson/primitive"

type FollowingType string

const (
	FollowingTypeUser     FollowingType = "user"
	FollowingTypeQuestion FollowingType = "question"
)

type Following struct {
	ID     primitive.ObjectID `bson:"_id,omitempty" json:"id"`
	User   primitive.ObjectID `bson:"user" json:"user"`
	Type   FollowingType      `bson:"type" json:"type"`
	Parent primitive.ObjectID `bson:"parent" json:"parent"`
}
