package data

import (
	"context"
	"elek/api/database"
	"elek/api/pkg/model"
	"sync"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type UserRepositoryInterface interface {
	Create(user *model.User) (string, error)
	FindByID(id string) (*model.User, error)
	UpdateCategories(userId string, categories []string) (model.User, error)
	UpdateInfo(userId, name string, birthdate time.Time, orientation model.Orientation) (model.User, error)
	FindAndUpdate(userId string, updates bson.M) (*model.User, error)
	IncrementLikes(ctx context.Context, id string) (*model.User, error)
	DecrementLikes(ctx context.Context, id string) (*model.User, error)
	IncrementDislikes(ctx context.Context, id string) (*model.User, error)
	DecrementDislikes(ctx context.Context, id string) (*model.User, error)
	RemoveProfileImage(userId string) error
	GetUserProfile(id string, currentUserId string) (*model.UserResponse, error)
	ListByIDs(ids []string, currentUserId string) ([]*model.UserResponse, error)
	ListSimilarUsers(ids []string, currentUserId string) ([]*model.UserResponse, error)
}

type UserRepository struct {
	collection *mongo.Collection
	database   mongo.Database
}

const (
	USER_COLLECTION_NAME = "users"
)

var (
	userRepositoryInstance *UserRepository
	userRepositoryOnce     sync.Once
	userRepositoryMutex    = &sync.Mutex{}
)

func NewUserRepository(db mongo.Database) UserRepositoryInterface {
	userRepositoryOnce.Do(func() {
		collection := db.Collection(USER_COLLECTION_NAME)

		// index := mongo.IndexModel{
		// 	Keys: bson.D{
		// 		{Key: "user", Value: 1},
		// 		{Key: "parent", Value: 1},
		// 	},
		// 	Options: options.Index().SetUnique(true),
		// }

		// _, err := collection.Indexes().CreateOne(context.Background(), index)
		// if err != nil {
		// 	panic(err)
		// }
		userRepositoryInstance = &UserRepository{
			database:   db,
			collection: collection,
		}
	})

	return userRepositoryInstance
}

func (r *UserRepository) Create(user *model.User) (string, error) {
	userRepositoryMutex.Lock()
	defer userRepositoryMutex.Unlock()
	user.ID = ksuid.New().String()
	user.CreatedAt = time.Now()
	user.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), user)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}

func (r *UserRepository) FindByID(id string) (*model.User, error) {
	var user model.User
	err := r.collection.FindOne(context.Background(), bson.M{"_id": id}).Decode(&user)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}

func (r *UserRepository) UpdateCategories(userId string, categories []string) (model.User, error) {
	updates := bson.M{
		"categories": categories,
		"updatedAt":  time.Now(),
	}
	updatedUser, err := r.FindAndUpdate(userId, updates)
	if err != nil {
		return model.User{}, err
	}
	if updatedUser.ID == "" {
		return model.User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}

func (r *UserRepository) GetUserProfile(id string, currentUserId string) (*model.UserResponse, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: id}}}}
	users, err := r.aggregate(match, currentUserId)
	if err != nil {
		return nil, err
	}
	if len(users) == 0 {
		return nil, model.ErrUserNotFound
	}
	return users[0], nil
}

func (r *UserRepository) ListByIDs(ids []string, currentUserId string) ([]*model.UserResponse, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$in", Value: ids}}}}}}
	return r.aggregate(match, currentUserId)
}

func (r *UserRepository) ListSimilarUsers(ids []string, currentUserId string) ([]*model.UserResponse, error) {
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
			{Key: "age", Value: database.Age("$birthdate")},
			{Key: "profileImage", Value: database.ProfileImage(currentUserId, "$_id", "$profileImage", "$isProfileImageSafe")},
		}}},
	}

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var users []*model.UserResponse
	if err = cursor.All(context.Background(), &users); err != nil {
		return nil, err
	}

	return users, nil
}

func (r *UserRepository) aggregate(match bson.D, currentUserId string) ([]*model.UserResponse, error) {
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
			{Key: "age", Value: database.Age("$birthdate")},
			{Key: "profileImage", Value: database.ProfileImage(currentUserId, "$_id", "$profileImage", "$isProfileImageSafe")},
		}}},
	}

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var users []*model.UserResponse
	if err = cursor.All(context.Background(), &users); err != nil {
		return nil, err
	}

	return users, nil
}

func (r *UserRepository) RemoveProfileImage(userId string) error {
	_, err := r.FindAndUpdate(userId, bson.M{
		"profileImage":       nil,
		"isProfileImageSafe": false,
	})
	return err
}

func (r *UserRepository) FindAndUpdate(userId string, updates bson.M) (*model.User, error) {
	var user model.User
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

func (r *UserRepository) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	var user model.User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": 1}}, opts).Decode(&user)
	return &user, err
}

func (r *UserRepository) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	var user model.User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": -1}}, opts).Decode(&user)
	return &user, err
}

func (r *UserRepository) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	var user model.User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": 1}}, opts).Decode(&user)
	return &user, err
}

func (r *UserRepository) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	var user model.User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(ctx, bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": -1}}, opts).Decode(&user)
	return &user, err
}

func (r *UserRepository) UpdateInfo(userId, name string, birthdate time.Time, orientation model.Orientation) (model.User, error) {
	updates := bson.M{
		"name":                  name,
		"birthdate":             birthdate,
		"orientation":           orientation,
		"registrationCompleted": true,
		"updatedAt":             time.Now(),
	}

	updatedUser, err := r.FindAndUpdate(userId, updates)
	if err != nil {
		return model.User{}, err
	}
	if updatedUser.ID == "" {
		return model.User{}, mongo.ErrNoDocuments
	}
	return *updatedUser, nil
}
