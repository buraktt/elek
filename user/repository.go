package user

import (
	"context"
	"elek/api/database"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type UserRepository interface {
	Create(user *User) (string, error)
	FindByID(id string) (*User, error)
	UpdateCategories(userId string, categories []string) (User, error)
	UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (User, error)
	FindAndUpdate(userId string, updates bson.M) (*User, error)
	IncrementLikes(id string) (*User, error)
	DecrementLikes(id string) (*User, error)
	IncrementDislikes(id string) (*User, error)
	DecrementDislikes(id string) (*User, error)
	RemoveProfileImage(userId string) error
	GetUserProfile(id string, currentUserId string) (*UserResponse, error)
	GetSimilarity(id string, currentUserId string) (*SimilarityResponse, error)
	ListByIDs(ids []string, currentUserId string) ([]*UserResponse, error)
	ListSimilarUsers(ids []string, currentUserId string) ([]*UserResponse, error)
}

type userRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) UserRepository {
	return &userRepository{
		collection: db.Collection("users"),
	}
}

func (r *userRepository) Create(user *User) (string, error) {
	user.ID = ksuid.New().String()
	user.CreatedAt = time.Now()
	user.UpdatedAt = time.Now()
	_, err := r.collection.InsertOne(context.Background(), user)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}

func (r *userRepository) FindByID(id string) (*User, error) {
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

func (r *userRepository) UpdateCategories(userId string, categories []string) (User, error) {
	updates := bson.M{
		"categories": categories,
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

func (r *userRepository) GetUserProfile(id string, currentUserId string) (*UserResponse, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: id}}}}
	users, err := r.aggregate(match, currentUserId)
	if err != nil {
		return nil, err
	}
	if len(users) == 0 {
		return nil, ErrUserNotFound
	}
	return users[0], nil
}

func (r *userRepository) GetSimilarity(id string, currentUserId string) (*SimilarityResponse, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: id}}}}

	pipeline := mongo.Pipeline{
		match,
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "votes"},
			{Key: "let", Value: bson.D{{Key: "userId", Value: "$_id"}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$eq", Value: []string{"$user", "$$userId"}},
					}},
				}}},
				bson.D{{Key: "$addFields", Value: bson.D{
					{Key: "questionChoiceId", Value: bson.D{{Key: "$concat", Value: []string{"$question", "_", "$choice"}}}},
				}}},
			}},
			{Key: "as", Value: "userVotes"},
		}}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "votes"},
			{Key: "let", Value: bson.D{{Key: "userId", Value: currentUserId}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$eq", Value: []string{"$user", currentUserId}},
					}},
				}}},
				bson.D{{Key: "$addFields", Value: bson.D{
					{Key: "questionChoiceId", Value: bson.D{{Key: "$concat", Value: []string{"$question", "_", "$choice"}}}},
				}}},
			}},
			{Key: "as", Value: "currentUserVotes"},
		}}},
		bson.D{{Key: "$addFields", Value: bson.D{
			{Key: "mutualQuestions", Value: bson.D{{Key: "$size", Value: bson.D{
				{Key: "$setIntersection", Value: []string{"$userVotes.question", "$currentUserVotes.question"}},
			}}}},
			{Key: "mutualChoices", Value: bson.D{{Key: "$size", Value: bson.D{
				{Key: "$setIntersection", Value: []string{"$userVotes.questionChoiceId", "$currentUserVotes.questionChoiceId"}},
			}}}},
		}}},
		bson.D{{Key: "$addFields", Value: bson.D{
			{Key: "mutualChoicesPercentage", Value: bson.D{
				{Key: "$cond", Value: bson.D{
					{Key: "if", Value: bson.D{{Key: "$eq", Value: []any{"$mutualQuestions", 0}}}},
					{Key: "then", Value: 0},
					{Key: "else", Value: bson.D{
						{Key: "$divide", Value: []string{"$mutualChoices", "$mutualQuestions"}},
					}},
				}},
			}},
		}}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 0},
			{Key: "mutualQuestions", Value: 1},
			{Key: "mutualAnswers", Value: "$mutualChoices"},
			{Key: "mutualAnswersPercentage", Value: "$mutualChoicesPercentage"},
		}}},
	}

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var results []*SimilarityResponse
	if err = cursor.All(context.Background(), &results); err != nil {
		return nil, err
	}

	if len(results) == 0 {
		return &SimilarityResponse{
			MutualQuestions:         0,
			MutualAnswers:           0,
			MutualAnswersPercentage: 0,
		}, nil
	}

	return results[0], nil
}

func (r *userRepository) ListByIDs(ids []string, currentUserId string) ([]*UserResponse, error) {
	match := bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$in", Value: ids}}}}}}
	return r.aggregate(match, currentUserId)
}

func (r *userRepository) ListSimilarUsers(ids []string, currentUserId string) ([]*UserResponse, error) {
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
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "votes"},
			{Key: "let", Value: bson.D{{Key: "userId", Value: "$_id"}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$eq", Value: []string{"$user", "$$userId"}},
					}},
				}}},
				bson.D{{Key: "$addFields", Value: bson.D{
					{Key: "questionChoiceId", Value: bson.D{{Key: "$concat", Value: []string{"$question", "_", "$choice"}}}},
				}}},
			}},
			{Key: "as", Value: "userVotes"},
		}}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "votes"},
			{Key: "let", Value: bson.D{{Key: "userId", Value: currentUserId}}},
			{Key: "pipeline", Value: mongo.Pipeline{
				bson.D{{Key: "$match", Value: bson.D{
					{Key: "$expr", Value: bson.D{
						{Key: "$eq", Value: []string{"$user", currentUserId}},
					}},
				}}},
				bson.D{{Key: "$addFields", Value: bson.D{
					{Key: "questionChoiceId", Value: bson.D{{Key: "$concat", Value: []string{"$question", "_", "$choice"}}}},
				}}},
			}},
			{Key: "as", Value: "currentUserVotes"},
		}}},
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
			{Key: "age", Value: bson.D{{Key: "$dateDiff", Value: bson.D{
				{Key: "startDate", Value: "$birthdate"},
				{Key: "endDate", Value: "$$NOW"},
				{Key: "unit", Value: "year"},
			}}}},
			{Key: "profileImage", Value: database.ProfileImage(currentUserId, "$_id", "$profileImage", "$isProfileImageSafe")},
			{Key: "mutualQuestions", Value: bson.D{{Key: "$size", Value: bson.D{
				{Key: "$setIntersection", Value: []string{"$userVotes.question", "$currentUserVotes.question"}},
			}}}},
			{Key: "mutualChoices", Value: bson.D{{Key: "$size", Value: bson.D{
				{Key: "$setIntersection", Value: []string{"$userVotes.questionChoiceId", "$currentUserVotes.questionChoiceId"}},
			}}}},
		}}},
		bson.D{{Key: "$addFields", Value: bson.D{
			{Key: "mutualChoicesPercentage", Value: bson.D{
				{Key: "$cond", Value: bson.D{
					{Key: "if", Value: bson.D{{Key: "$eq", Value: []any{"$mutualQuestions", 0}}}},
					{Key: "then", Value: 0},
					{Key: "else", Value: bson.D{
						{Key: "$divide", Value: []string{"$mutualChoices", "$mutualQuestions"}},
					}},
				}},
			}},
		}}},
	}

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var users []*UserResponse
	if err = cursor.All(context.Background(), &users); err != nil {
		return nil, err
	}

	return users, nil
}

func (r *userRepository) aggregate(match bson.D, currentUserId string) ([]*UserResponse, error) {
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
			{Key: "age", Value: bson.D{{Key: "$dateDiff", Value: bson.D{
				{Key: "startDate", Value: "$birthdate"},
				{Key: "endDate", Value: "$$NOW"},
				{Key: "unit", Value: "year"},
			}}}},
			{Key: "profileImage", Value: database.ProfileImage(currentUserId, "$_id", "$profileImage", "$isProfileImageSafe")},
		}}},
	}

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var users []*UserResponse
	if err = cursor.All(context.Background(), &users); err != nil {
		return nil, err
	}

	return users, nil
}

func (r *userRepository) RemoveProfileImage(userId string) error {
	_, err := r.FindAndUpdate(userId, bson.M{
		"profileImage":       nil,
		"isProfileImageSafe": false,
	})
	return err
}

func (r *userRepository) FindAndUpdate(userId string, updates bson.M) (*User, error) {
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

func (r *userRepository) IncrementLikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": 1}}, opts).Decode(&user)
	return &user, err
}

func (r *userRepository) DecrementLikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"likes": -1}}, opts).Decode(&user)
	return &user, err
}

func (r *userRepository) IncrementDislikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": 1}}, opts).Decode(&user)
	return &user, err
}

func (r *userRepository) DecrementDislikes(id string) (*User, error) {
	var user User
	opts := options.FindOneAndUpdate().SetReturnDocument(options.After)
	err := r.collection.FindOneAndUpdate(context.Background(), bson.M{"_id": id}, bson.M{"$inc": bson.M{"dislikes": -1}}, opts).Decode(&user)
	return &user, err
}

func (r *userRepository) UpdateInfo(userId, name string, birthdate time.Time, orientation Orientation) (User, error) {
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
