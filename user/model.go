package user

import "time"

type UserCategoryBase struct {
	ID       string `bson:"_id" json:"id"`
	IsActive bool   `bson:"isActive" json:"isActive"`
}

type UserCategory struct {
	UserCategoryBase `bson:",inline" json:",inline"`
	LastQuestionId   string `bson:"lastQuestionId,omitempty" json:"lastQuestionId,omitempty"`
}

type UserCategoryInput struct {
	UserCategoryBase `bson:",inline" json:",inline"`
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

type MeResponse struct {
	ID                    string              `json:"id"`
	Name                  string              `json:"name"`
	Birthdate             *time.Time          `json:"birthdate,omitempty"`
	Audience              Audience            `json:"audience,omitempty"`
	Categories            []UserCategoryInput `json:"categories"`
	RegistrationCompleted bool                `json:"registrationCompleted"`
	SetupCompleted        bool                `json:"setupCompleted"`
}
