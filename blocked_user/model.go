package blocked_user

import "time"

type BlockedUser struct {
	ID            string    `bson:"_id,omitempty" json:"id"`
	UserID        string    `bson:"userId" json:"userId"`
	BlockedUserID string    `bson:"blockedUserId" json:"blockedUserId"`
	CreatedAt     time.Time `bson:"createdAt" json:"createdAt"`
}

type BlockUserRequest struct {
	BlockedUserID string `json:"blockedUserId"`
}

type BlockedUserWithUser struct {
	ID            string `bson:"_id" json:"id"`
	BlockedUserID string `bson:"blockedUserId" json:"blockedUserId"`
	Name          string `bson:"name" json:"name"`
	ProfileImage  string `bson:"profileImage" json:"profileImage"`
	Age           int    `bson:"age" json:"age"`
}
