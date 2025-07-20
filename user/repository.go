package user

import (
	"context"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repository interface {
	Create(user *User) (string, error)
	FindByID(id string) (*User, error)
	Update(user *User) (*User, error)
	UpdateCategories(userId string, categories []UserCategory) (User, error)
	UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (User, error)
	FindAndUpdate(userId string, updates bson.M) (*User, error)
	IncrementLikes(id string) (*User, error)
	DecrementLikes(id string) (*User, error)
	IncrementDislikes(id string) (*User, error)
	DecrementDislikes(id string) (*User, error)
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

func (r *repository) Update(user *User) (*User, error) {
	user.UpdatedAt = time.Now()
	updates := bson.M{
		"profileImage":       user.ProfileImage,
		"isProfileImageSafe": user.IsProfileImageSafe,
		"updatedAt":          user.UpdatedAt,
	}
	return r.FindAndUpdate(user.ID, updates)
}

func (r *repository) UpdateCategories(userId string, finalCategories []UserCategory) (User, error) {
	updates := bson.M{
		"categories": finalCategories,
		"updatedAt":  time.Now(),
	}
	updatedUser, err := r.FindAndUpdate(userId, updates)
	if err != nil {
		return User{}, err
	}
	if updatedUser.ID == "" {
		return User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}

func (r *repository) FindAndUpdate(userId string, updates bson.M) (*User, error) {
	var user User
	err := r.collection.FindOneAndUpdate(context.Background(),
		bson.M{"_id": userId},
		bson.M{"$set": updates},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)

	if err != nil {
		return nil, err
	}

	return &user, nil
}

func (r *repository) IncrementLikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": 1}}, opts).Decode(&user)
	return &user, err
}

func (r *repository) DecrementLikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": -1}}, opts).Decode(&user)
	return &user, err
}

func (r *repository) IncrementDislikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": 1}}, opts).Decode(&user)
	return &user, err
}

func (r *repository) DecrementDislikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": -1}}, opts).Decode(&user)
	return &user, err
}

func (r *repository) UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (User, error) {
	updates := bson.M{
		"name":                  name,
		"birthdate":             birthdate,
		"orientation":           orientation,
		"registrationCompleted": true,
		"updatedAt":             time.Now(),
	}

	updatedUser, err := r.FindAndUpdate(userId, updates)
	if err != nil {
		return User{}, err
	}
	if updatedUser.ID == "" {
		return User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}
