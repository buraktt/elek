package user

import "time"

type User struct {
	ID        string    `bson:"_id,omitempty"`
	IsActive  bool      `bson:"isActive"`
	Name      string    `bson:"name,omitempty"`
	CreatedAt time.Time `bson:"createdAt"`
	UpdatedAt time.Time `bson:"updatedAt"`
}
