package badge

import "time"

type Badge struct {
	ID        string    `bson:"_id"`
	User      string    `bson:"user"`
	Badge     string    `bson:"badge"`
	CreatedAt time.Time `bson:"createdAt"`
	Meta      any       `bson:"meta"`
}
