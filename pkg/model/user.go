package model

import "time"

type UserState string

const (
	UserStateRegister                 UserState = "register"
	UserStateCategories               UserState = "categories"
	UserStateCommunicationPreferences UserState = "communicationPreferences"
)

type User struct {
	ID                    string     `bson:"_id,omitempty" json:"id"`
	IsActive              bool       `bson:"isActive" json:"isActive"`
	State                 *UserState `bson:"state,omitempty" json:"state,omitempty"`
	Name                  string     `bson:"name,omitempty" json:"name"`
	Birthdate             *time.Time `bson:"birthdate,omitempty" json:"birthdate,omitempty"`
	Categories            []string   `bson:"categories" json:"categories"`
	Labels                []string   `bson:"labels,omitempty" json:"-"`
	RegistrationCompleted bool       `bson:"registrationCompleted" json:"registrationCompleted"`
	SetupCompleted        bool       `bson:"setupCompleted" json:"setupCompleted"`
	Likes                 int        `bson:"likes" json:"likes"`
	Dislikes              int        `bson:"dislikes" json:"dislikes"`
	Comments              int        `bson:"comments" json:"comments"`
	Chats                 []string   `bson:"chats" json:"chats"`
	CreatedAt             time.Time  `bson:"createdAt" json:"-"`
	UpdatedAt             time.Time  `bson:"updatedAt" json:"-"`
	ProfileImage          string     `bson:"profileImage,omitempty" json:"profileImage,omitempty"`
	IsProfileImageSafe    bool       `bson:"isProfileImageSafe" json:"isProfileImageSafe"`
	ChatThreshold         int        `bson:"chatThreshold" json:"chatThreshold"`
	NotifyOnPublish       bool       `bson:"notifyOnPublish" json:"notifyOnPublish"`
	NotifyOnFollow        bool       `bson:"notifyOnFollow" json:"notifyOnFollow"`
	NotifyOnReply         bool       `bson:"notifyOnReply" json:"notifyOnReply"`
}

type UpdateInfoRequest struct {
	Name      string `json:"name"`
	Birthdate string `json:"birthdate"`
}

type UpdateInfoResponse struct {
	Name      string     `json:"name"`
	Birthdate *time.Time `json:"birthdate,omitempty"`
}

type MeResponse struct {
	ID                    string     `json:"id"`
	Name                  string     `json:"name"`
	Birthdate             *time.Time `json:"birthday,omitempty"`
	Categories            []string   `json:"categories"`
	RegistrationCompleted bool       `json:"registrationCompleted"`
	SetupCompleted        bool       `json:"setupCompleted"`
	ProfileImage          string     `json:"profileImage,omitempty"`
	IsProfileImageSafe    bool       `json:"isProfileImageSafe"`
	ChatThreshold         int        `json:"chatThreshold"`
	NotifyOnPublish       bool       `json:"notifyOnPublish"`
	NotifyOnFollow        bool       `json:"notifyOnFollow"`
	NotifyOnReply         bool       `json:"notifyOnReply"`
	State                 string     `json:"state,omitempty"`
}

type RegisterRequest struct {
	Email string `json:"email"`
}

type LoginWithEmailRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type LoginResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
}

type LoginWithGoogleRequest struct {
	IdToken string `json:"idToken"`
}

type LoginWithAppleRequest struct {
	IdToken           string `json:"idToken"`
	AuthorizationCode string `json:"authorizationCode"`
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
	Categories   []string `json:"categories"`
	IsOnboarding bool     `json:"isOnboarding,omitempty"`
}

type UploadImageResponse struct {
	Id        string `json:"id"`
	SignedUrl string `json:"signedUrl"`
}

type UserResponse struct {
	ID           string `bson:"_id" json:"id"`
	Name         string `bson:"name" json:"name"`
	Age          int    `bson:"age" json:"age"`
	ProfileImage string `bson:"profileImage,omitempty" json:"profileImage,omitempty"`
}

type UserProfile struct {
	UserResponse `json:",inline" bson:",inline"`
	Comments     int  `bson:"comments" json:"comments"`
	Likes        int  `bson:"likes" json:"likes"`
	Dislikes     int  `bson:"dislikes" json:"dislikes"`
	Votes        int  `bson:"votes" json:"votes"`
	IsFollowing  bool `bson:"isFollowing" json:"isFollowing"`
	// Similarity score to the current user (0.0 - 1.0). Populated when fetching a profile
	Similarity float64 `bson:"similarity,omitempty" json:"similarity,omitempty"`
	// ChatId is the id of a direct chat between the current user and this user, if any
	ChatId string `bson:"chatId,omitempty" json:"chatId,omitempty"`
}

type UserFilters struct {
	Categories []string `json:"categories"`
	Labels     []string `json:"labels"`
}

type UpdateCommunicationSettingsRequest struct {
	ChatThreshold   int  `json:"chatThreshold"`
	NotifyOnPublish bool `json:"notifyOnPublish"`
	NotifyOnFollow  bool `json:"notifyOnFollow"`
	NotifyOnReply   bool `json:"notifyOnReply"`
	IsOnboarding    bool `json:"isOnboarding,omitempty"`
}
