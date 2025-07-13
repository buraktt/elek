package user

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
)

type Repository interface {
	Create(user *User) (string, error)
	FindByID(id string) (*User, error)
	UpdateCategories(user *User) (MeResponse, error)
}

type repository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) Repository {
	return &repository{
		collection: db.Collection("users"),
	}
}

func (r *repository) Create(user *User) (string, error) {
	user.ID = ksuid.New().String()
	user.CreatedAt = time.Now()
	user.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), user)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}

func (r *repository) FindByID(id string) (*User, error) {
	var user User
	err := r.collection.FindOne(context.Background(), bson.M{"_id": id}).Decode(&user)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *repository) UpdateCategories(user *User) (MeResponse, error) {
	user.UpdatedAt = time.Now()
	_, err := r.collection.UpdateOne(
		context.Background(),
		bson.M{"_id": user.ID},
		bson.M{"$set": bson.M{"categories": user.Categories, "updatedAt": user.UpdatedAt}},
	)
	if err != nil {
		return MeResponse{}, err
	}
	var updatedCategories []UserCategoryInput
	for _, category := range user.Categories {
		updatedCategories = append(updatedCategories, UserCategoryInput{
			UserCategoryBase: category.UserCategoryBase,
		})
	}
	return MeResponse{
		ID:                    user.ID,
		Name:                  user.Name,
		Birthdate:             user.Birthdate,
		Orientation:           user.Orientation,
		Categories:            updatedCategories,
		RegistrationCompleted: user.RegistrationCompleted,
		SetupCompleted:        user.SetupCompleted,
	}, nil
}
