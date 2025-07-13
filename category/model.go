package category

import "time"

type Category struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	Label     string    `bson:"label" json:"label"`
	Questions int       `bson:"questions" json:"questions"`
	Votes     int       `bson:"votes" json:"votes"`
	Skips     int       `bson:"skips" json:"skips"`
	CreatedBy string    `bson:"createdBy" json:"createdBy"`
	UpdatedBy string    `bson:"updatedBy,omitempty" json:"updatedBy,omitempty"`
	CreatedAt time.Time `bson:"createdAt" json:"createdAt"`
	UpdatedAt time.Time `bson:"updatedAt" json:"updatedAt"`
	IsActive  bool      `bson:"isActive" json:"isActive"`
}

type ListCategory struct {
	ID    string `bson:"_id" json:"id"`
	Label string `bson:"label" json:"label"`
}
