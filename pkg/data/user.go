package data

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/util/database"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type UserRepositoryInterface interface {
	Create(ctx context.Context, user *model.User) (string, error)
	FindByID(ctx context.Context, id string) (*model.User, error)
	UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.User, error)
	UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.User, error)
	UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool) (model.User, error)
	FindAndUpdate(ctx context.Context, userId string, updates bson.M) (*model.User, error)
	IncrementLikes(ctx context.Context, id string) (*model.User, error)
	DecrementLikes(ctx context.Context, id string) (*model.User, error)
	IncrementDislikes(ctx context.Context, id string) (*model.User, error)
	DecrementDislikes(ctx context.Context, id string) (*model.User, error)
	RemoveProfileImage(ctx context.Context, userId string) error
	GetUserProfile(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error)
	ListSimilarUsers(ctx context.Context, ids []string, currentUserId string) ([]*model.UserResponse, error)
	Delete(ctx context.Context, id string) error
}

type UserRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	USER_COLLECTION_NAME = "users"

	USER_CATEGORIES_FIELD_NAME       = "categories"
	USER_LIKES_FIELD_NAME            = "likes"
	USER_FIELD_UPDATED_AT            = "updatedAt"
	USER_FIELD_STATE                 = "state"
	USER_FIELD_NAME                  = "name"
	USER_FIELD_BIRTHDATE             = "birthdate"
	USER_FIELD_PROFILE_IMAGE         = "profileImage"
	USER_FIELD_IS_PROFILE_IMAGE_SAFE = "isProfileImageSafe"
	USER_FIELD_CHAT_THRESHOLD        = "chatThreshold"
	USER_FIELD_NOTIFY_ON_PUBLISH     = "notifyOnPublish"
	USER_FIELD_NOTIFY_ON_FOLLOW      = "notifyOnFollow"
	USER_FIELD_NOTIFY_ON_REPLY       = "notifyOnReply"
	USER_FIELD_DISLIKES              = "dislikes"
	USER_FIELD_IS_FOLLOWING          = "isFollowing"
	USER_FIELD_AGE                   = "age"
	USER_FIELD_IS_ACTIVE             = "isActive"
)

var (
	userRepositoryInstance *UserRepository
	userRepositoryOnce     sync.Once
	userRepositoryMutex    = &sync.Mutex{}
)

func NewUserRepository(db mongo.Database) UserRepositoryInterface {
	userRepositoryOnce.Do(func() {
		collection := db.Collection(USER_COLLECTION_NAME)

		userRepositoryInstance = &UserRepository{
			database:   db,
			collection: collection,
		}
	})

	return userRepositoryInstance
}

func (r *UserRepository) Create(ctx context.Context, user *model.User) (string, error) {
	userRepositoryMutex.Lock()
	defer userRepositoryMutex.Unlock()
	user.ID = ksuid.New().String()
	user.CreatedAt = time.Now()
	user.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(ctx, user)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}

func (r *UserRepository) FindByID(ctx context.Context, id string) (*model.User, error) {
	var user model.User
	err := r.collection.FindOne(ctx, bson.M{"_id": id}).Decode(&user)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.User, error) {
	updates := bson.M{
		USER_CATEGORIES_FIELD_NAME: categories,
		USER_FIELD_UPDATED_AT:      time.Now(),
	}
	if isOnboarding {
		updates[USER_FIELD_STATE] = "communicationPreferences"
	}
	updatedUser, err := r.FindAndUpdate(ctx, userId, updates)
	if err != nil {
		return model.User{}, err
	}
	if updatedUser.ID == "" {
		return model.User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}

func (r *UserRepository) GetUserProfile(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: id}}}}
	pipeline := mongo.Pipeline{
		match,
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "followings"},
			{Key: "let", Value: bson.D{{Key: "userId", Value: "$_id"}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$and", Value: []bson.D{
							{{Key: "$eq", Value: []string{"$parent", "$$userId"}}},
							{{Key: "$eq", Value: []string{"$user", currentUserId}}},
						}},
					}},
				}}},
			}},
			{Key: "as", Value: "following"},
		}}},
		bson.D{{Key: "$addFields", Value: bson.D{
			{Key: "isFollowing", Value: bson.D{{Key: "$gt", Value: []any{bson.D{{Key: "$size", Value: "$following"}}, 0}}}},
			{Key: "age", Value: database.Age("$" + USER_FIELD_BIRTHDATE)},
			{Key: "profileImage", Value: database.ProfileImage(currentUserId, "$_id", "$"+USER_FIELD_PROFILE_IMAGE, "$"+USER_FIELD_IS_PROFILE_IMAGE_SAFE)},
		}}},
	}

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var users []*model.UserProfile
	if err = cursor.All(ctx, &users); err != nil {
		return nil, err
	}

	if len(users) == 0 {
		return nil, model.ErrUserNotFound
	}
	return users[0], nil
}

func (r *UserRepository) ListSimilarUsers(ctx context.Context, ids []string, currentUserId string) ([]*model.UserResponse, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$in", Value: ids}}}}}}

	addOrderField := bson.D{
		{Key: "$addFields", Value: bson.D{
			{Key: "order", Value: bson.D{
				{Key: "$indexOfArray", Value: bson.A{ids, "$_id"}},
			}},
		}},
	}

	sort := bson.D{{Key: "$sort", Value: bson.D{{Key: "order", Value: 1}}}}

	pipeline := mongo.Pipeline{
		match,
		addOrderField,
		sort,
		bson.D{{Key: "$addFields", Value: bson.D{
			{Key: "age", Value: database.Age("$" + USER_FIELD_BIRTHDATE)},
			{Key: "profileImage", Value: database.ProfileImage(currentUserId, "$_id", "$"+USER_FIELD_PROFILE_IMAGE, "$"+USER_FIELD_IS_PROFILE_IMAGE_SAFE)},
		}}},
	}

	cursor, err := r.collection.Aggregate(ctx, pipeline)
	if err != nil {
		return nil, err
	}

	var users []*model.UserResponse
	if err = cursor.All(ctx, &users); err != nil {
		return nil, err
	}

	return users, nil
}

func (r *UserRepository) RemoveProfileImage(ctx context.Context, userId string) error {
	_, err := r.FindAndUpdate(ctx, userId, bson.M{
		USER_FIELD_PROFILE_IMAGE:         nil,
		USER_FIELD_IS_PROFILE_IMAGE_SAFE: false,
	})
	return err
}

func (r *UserRepository) FindAndUpdate(ctx context.Context, userId string, updates bson.M) (*model.User, error) {
	var user model.User
	err := r.collection.FindOneAndUpdate(ctx,
		bson.M{model.ID_FIELD_NAME: userId},
		bson.M{"$set": updates},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)

	if err != nil {
		return nil, err
	}

	return &user, nil
}

func (r *UserRepository) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	userRepositoryMutex.Lock()
	defer userRepositoryMutex.Unlock()

	var user model.User
	err := r.collection.FindOneAndUpdate(ctx,
		bson.M{model.ID_FIELD_NAME: id},
		bson.M{"$inc": bson.M{USER_LIKES_FIELD_NAME: 1}},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	userRepositoryMutex.Lock()
	defer userRepositoryMutex.Unlock()

	var user model.User
	err := r.collection.FindOneAndUpdate(ctx,
		bson.M{model.ID_FIELD_NAME: id},
		bson.M{"$inc": bson.M{USER_LIKES_FIELD_NAME: -1}},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	userRepositoryMutex.Lock()
	defer userRepositoryMutex.Unlock()

	var user model.User
	err := r.collection.FindOneAndUpdate(ctx,
		bson.M{"_id": id},
		bson.M{"$inc": bson.M{USER_FIELD_DISLIKES: 1}},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	userRepositoryMutex.Lock()
	defer userRepositoryMutex.Unlock()

	var user model.User
	err := r.collection.FindOneAndUpdate(ctx,
		bson.M{"_id": id},
		bson.M{"$inc": bson.M{USER_FIELD_DISLIKES: -1}},
		options.FindOneAndUpdate().SetReturnDocument(options.After),
	).Decode(&user)
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.User, error) {
	updates := bson.M{
		USER_FIELD_NAME:       name,
		USER_FIELD_BIRTHDATE:  birthdate,
		USER_FIELD_UPDATED_AT: time.Now(),
		USER_FIELD_STATE:      model.UserStateCategories,
	}

	updatedUser, err := r.FindAndUpdate(ctx, userId, updates)
	if err != nil {
		return model.User{}, err
	}
	if updatedUser.ID == "" {
		return model.User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}

func (r *UserRepository) UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool) (model.User, error) {
	updates := bson.M{
		USER_FIELD_CHAT_THRESHOLD:    chatThreshold,
		USER_FIELD_NOTIFY_ON_PUBLISH: notifyOnPublish,
		USER_FIELD_NOTIFY_ON_FOLLOW:  notifyOnFollow,
		USER_FIELD_NOTIFY_ON_REPLY:   notifyOnReply,
		USER_FIELD_UPDATED_AT:        time.Now(),
	}

	updatedUser, err := r.FindAndUpdate(ctx, userId, updates)
	if err != nil {
		return model.User{}, err
	}
	if updatedUser.ID == "" {
		return model.User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}

func (r *UserRepository) Delete(ctx context.Context, id string) error {
	_, err := r.collection.DeleteOne(ctx, bson.M{"_id": id})
	return err
}
