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
