package model

import "time"

type Badge struct {
	ID        string     `bson:"_id" json:"id"`
	User      string     `bson:"user" json:"user"`
	Badge     string     `bson:"badge" json:"badge"`
	CreatedAt time.Time  `bson:"createdAt" json:"createdAt"`
	Meta      any        `bson:"meta,omitempty" json:"meta,omitempty"`
	ExpiresAt *time.Time `bson:"expiresAt,omitempty" json:"expiresAt,omitempty"`
}

type UserBadgeResponse struct {
	Badge     string     `json:"badge"`
	Meta      any        `json:"meta,omitempty"`
	ExpiresAt *time.Time `json:"expiresAt,omitempty"`
}
