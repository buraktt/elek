package identity


import "time"

type RefreshToken struct {
	ID        string    `bson:"_id,omitempty"`
	Token     string    `bson:"token"`
	UserID    string    `bson:"user"`
	CreatedAt time.Time `bson:"createdAt"`
}
