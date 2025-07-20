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

type MeUserCategory struct {
	UserCategoryBase `bson:",inline" json:",inline"`
}

type User struct {
	ID                    string         `bson:"_id,omitempty" json:"id"`
	IsActive              bool           `bson:"isActive" json:"isActive"`
	Name                  string         `bson:"name,omitempty" json:"name"`
	Birthdate             *time.Time     `bson:"birthdate,omitempty" json:"birthdate,omitempty"`
	Orientation           Orientation    `bson:"orientation,omitempty" json:"orientation,omitempty"`
	Categories            []UserCategory `bson:"categories" json:"categories"`
	RegistrationCompleted bool           `bson:"registrationCompleted" json:"registrationCompleted"`
	SetupCompleted        bool           `bson:"setupCompleted" json:"setupCompleted"`
	Likes                 int            `bson:"likes" json:"likes"`
	Dislikes              int            `bson:"dislikes" json:"dislikes"`
	Comments              int            `bson:"comments" json:"comments"`
	Chats                 []string       `bson:"chats" json:"chats"`
	CreatedAt             time.Time      `bson:"createdAt" json:"-"`
	UpdatedAt             time.Time      `bson:"updatedAt" json:"-"`
	ProfileImage          string         `bson:"profileImage,omitempty" json:"profileImage,omitempty"`
	IsProfileImageSafe    bool           `bson:"isProfileImageSafe" json:"isProfileImageSafe"`
}

type UpdateInfoRequest struct {
	Name        string      `json:"name"`
	Birthdate   string      `json:"birthdate"`
	Orientation Orientation `json:"orientation"`
}

type MeResponse struct {
	ID                    string           `json:"id"`
	Name                  string           `json:"name"`
	Birthdate             *time.Time       `json:"birthdate,omitempty"`
	Orientation           Orientation      `json:"orientation,omitempty"`
	Categories            []MeUserCategory `json:"categories"`
	RegistrationCompleted bool             `json:"registrationCompleted"`
	SetupCompleted        bool             `json:"setupCompleted"`
	ProfileImage          string           `json:"profileImage,omitempty"`
	IsProfileImageSafe    bool             `json:"isProfileImageSafe"`
}

type LoginWithEmailResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
}
