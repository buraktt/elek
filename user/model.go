package user

import "time"

type UserCategory struct {
	ID             string `bson:"_id" json:"id"`
	IsActive       bool   `bson:"isActive" json:"isActive"`
	LastQuestionId string `bson:"lastQuestionId" json:"lastQuestionId"`
}

type User struct {
	ID                    string         `bson:"_id,omitempty" json:"id"`
	IsActive              bool           `bson:"isActive" json:"isActive"`
	Name                  string         `bson:"name,omitempty" json:"name"`
	Birthdate             *time.Time     `bson:"birthdate,omitempty" json:"birthdate,omitempty"`
	Audience              Audience       `bson:"audience,omitempty" json:"audience,omitempty"`
	Categories            []UserCategory `bson:"categories" json:"categories"`
	RegistrationCompleted bool           `bson:"registrationCompleted" json:"registrationCompleted"`
	SetupCompleted        bool           `bson:"setupCompleted" json:"setupCompleted"`
	CreatedAt             time.Time      `bson:"createdAt" json:"-"`
	UpdatedAt             time.Time      `bson:"updatedAt" json:"-"`
}
