package blocked_user

import (
	"context"
	"os"
	"time"

	"github.com/segmentio/ksuid"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type BlockedUserRepository interface {
	BlockUser(userID, blockedUserID string) error
	RemoveBlock(userID, blockedUserID string) error
	IsBlocked(userID, blockedUserID string) (bool, error)
	GetBlockedUsers(userID, before, after string, limit int) ([]BlockedUserWithUser, error)
}

type blockedUserRepository struct {
	collection *mongo.Collection
}

func NewRepository(db *mongo.Database) BlockedUserRepository {
	collection := db.Collection("blocked_users")
	indexModel := mongo.IndexModel{
		Keys: bson.M{
			"userId":        1,
			"blockedUserId": 1,
		},
		Options: options.Index().SetUnique(true),
	}
	_, _ = collection.Indexes().CreateOne(context.Background(), indexModel)

	return &blockedUserRepository{
		collection: collection,
	}
}

func (r *blockedUserRepository) BlockUser(userID, blockedUserID string) error {
	_, err := r.collection.InsertOne(context.Background(), BlockedUser{
		ID:            ksuid.New().String(),
		UserID:        userID,
		BlockedUserID: blockedUserID,
		CreatedAt:     time.Now(),
	})
	return err
}

func (r *blockedUserRepository) RemoveBlock(userID, blockedUserID string) error {
	_, err := r.collection.DeleteOne(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	return err
}

func (r *blockedUserRepository) IsBlocked(userID, blockedUserID string) (bool, error) {
	count, err := r.collection.CountDocuments(context.Background(), bson.M{
		"userId":        userID,
		"blockedUserId": blockedUserID,
	})
	if err != nil {
		return false, err
	}
	return count > 0, nil
}

func (r *blockedUserRepository) GetBlockedUsers(userID, before, after string, limit int) ([]BlockedUserWithUser, error) {
	pipeline := mongo.Pipeline{
		bson.D{{Key: "$match", Value: bson.D{{Key: "userId", Value: userID}}}},
	}

	sortOrder := -1
	if after != "" {
		sortOrder = 1
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$gt", Value: after}}}}}},
		)
	}

	if before != "" {
		pipeline = append(pipeline,
			bson.D{{Key: "$match", Value: bson.D{{Key: "_id", Value: bson.D{{Key: "$lt", Value: before}}}}}},
		)
	}

	pipeline = append(pipeline,
		bson.D{{Key: "$sort", Value: bson.D{{Key: "createdAt", Value: sortOrder}}}},
		bson.D{{Key: "$limit", Value: limit}},
		bson.D{{Key: "$lookup", Value: bson.D{
			{Key: "from", Value: "users"},
			{Key: "localField", Value: "blockedUserId"},
			{Key: "foreignField", Value: "_id"},
			{Key: "as", Value: "user"},
		}}},
		bson.D{{Key: "$unwind", Value: "$user"}},
		bson.D{{Key: "$project", Value: bson.D{
			{Key: "_id", Value: 1},
			{Key: "blockedUserId", Value: "$blockedUserId"},
			{Key: "name", Value: "$user.name"},
			{Key: "profileImage", Value: bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$eq": []any{"$user._id", userID},
					},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$user.profileImage"}},
					"else": bson.M{
						"$cond": bson.M{
							"if": bson.M{
								"$and": []bson.M{
									{"$ne": []any{"$user._id", userID}},
									{"$eq": []any{"$user.isProfileImageSafe", true}},
								},
							},
							"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$user.profileImage"}},
							"else": nil,
						},
					},
				},
			}},
			{Key: "age", Value: bson.M{
				"$dateDiff": bson.M{
					"startDate": "$user.birthdate",
					"endDate":   "$$NOW",
					"unit":      "year",
				},
			}},
		}}},
	)

	cursor, err := r.collection.Aggregate(context.Background(), pipeline)
	if err != nil {
		return nil, err
	}

	var blockedUsers []BlockedUserWithUser
	if err = cursor.All(context.Background(), &blockedUsers); err != nil {
		return nil, err
	}

	return blockedUsers, nil
}
