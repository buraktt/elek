package vote

import "time"

type Vote struct {
	ID        string    `bson:"_id,omitempty" json:"id"`
	User      string    `bson:"user" json:"user"`
	Category  string    `bson:"category" json:"category"`
	Question  string    `bson:"question" json:"question"`
	Choice    string    `bson:"choice" json:"choice"`
	ChoiceId  string    `bson:"choiceId,omitempty" json:"choiceId,omitempty"`
	CreatedAt time.Time `bson:"createdAt" json:"createdAt"`
	UpdatedAt time.Time `bson:"updatedAt" json:"updatedAt"`
}
