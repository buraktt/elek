package user

import "time"

type User struct {
	ID                    string    `bson:"_id,omitempty"`
	IsActive              bool      `bson:"isActive"`
	Name                  string    `bson:"name,omitempty"`
	Birthdate             time.Time `bson:"birthdate,omitempty"`
	Gender                EGenders  `bson:"gender,omitempty"`
	RegistrationCompleted bool      `bson:"registrationCompleted"`
	SetupCompleted        bool      `bson:"setupCompleted"`
	CreatedAt             time.Time `bson:"createdAt"`
	UpdatedAt             time.Time `bson:"updatedAt"`
}
