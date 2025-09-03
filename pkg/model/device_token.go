package model

import "time"

type DeviceToken struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	User      string    `bson:"user" json:"user"`
	Device    string    `bson:"device" json:"device"`
	Token     string    `bson:"token" json:"token"`
	Platform  string    `bson:"platform,omitempty" json:"platform,omitempty"`
	CreatedAt time.Time `bson:"createdAt" json:"-"`
	UpdatedAt time.Time `bson:"updatedAt" json:"-"`
}

type RegisterDeviceTokenRequest struct {
	DeviceToken string `json:"deviceToken"`
	Device      string `json:"device"`
	Platform    string `json:"platform,omitempty"`
}
