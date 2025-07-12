package user

import "time"

type User struct {
	ID                    string     `bson:"_id,omitempty" json:"id"`
	IsActive              bool       `bson:"isActive" json:"isActive"`
	Name                  string     `bson:"name,omitempty" json:"name"`
	Birthdate             *time.Time `bson:"birthdate,omitempty" json:"birthdate,omitempty"`
	Audience              Audience   `bson:"audience,omitempty" json:"audience,omitempty"`
	RegistrationCompleted bool       `bson:"registrationCompleted" json:"registrationCompleted"`
	SetupCompleted        bool       `bson:"setupCompleted" json:"setupCompleted"`
	CreatedAt             time.Time  `bson:"createdAt" json:"-"`
	UpdatedAt             time.Time  `bson:"updatedAt" json:"-"`
}
