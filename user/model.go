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

type UpdateInfoResponse struct {
	Name        string      `json:"name"`
	Birthdate   *time.Time  `json:"birthdate,omitempty"`
	Orientation Orientation `json:"orientation,omitempty"`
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

type RegisterRequest struct {
	Email string `json:"email"`
}

type LoginWithEmailRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type LoginWithEmailResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
}

type RefreshAccessTokenRequest struct {
	RefreshToken string `json:"refreshToken"`
}

type RefreshAccessTokenResponse struct {
	AccessToken string `json:"accessToken"`
}

type FinalizeUploadImageRequest struct {
	ImageId string `json:"imageId"`
}

type FinalizeUploadImageResponse struct {
	ProfileImage       string `json:"profileImage"`
	IsProfileImageSafe bool   `json:"isProfileImageSafe"`
}

type UpdateCategoriesRequest struct {
	Categories []UserCategoryInput `json:"categories"`
}

type UpdateCategoriesResponse struct {
	Categories []MeUserCategory `json:"categories"`
}

type UploadImageResponse struct {
	Id        string `json:"id"`
	SignedUrl string `json:"signedUrl"`
}

type UserResponse struct {
	ID                      string  `bson:"_id" json:"id"`
	Name                    string  `json:"name"`
	Age                     int     `json:"age"`
	ProfileImage            string  `json:"profileImage,omitempty"`
	Comments                int     `json:"comments"`
	Likes                   int     `json:"likes"`
	Dislikes                int     `json:"dislikes"`
	Votes                   int     `json:"votes"`
	IsFollowing             bool    `json:"isFollowing"`
	MutualQuestions         int     `bson:"mutualQuestions" json:"mutualQuestions"`
	MutualChoices           int     `bson:"mutualChoices" json:"mutualChoices"`
	MutualChoicesPercentage float64 `bson:"mutualChoicesPercentage" json:"mutualChoicesPercentage"`
}
