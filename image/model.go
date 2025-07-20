package image

import "time"

type Image struct {
	ID         string     `bson:"_id" json:"id"`
	CreatedBy  string     `bson:"createdBy" json:"createdBy"`
	IsUploaded bool       `bson:"isUploaded" json:"isUploaded"`
	CreatedAt  time.Time  `bson:"createdAt" json:"createdAt"`
	UploadedAt *time.Time `bson:"uploadedAt,omitempty" json:"uploadedAt,omitempty"`
	Path       string     `bson:"path" json:"path"`
	IsSafe     bool       `bson:"isSafe" json:"isSafe"`
}
