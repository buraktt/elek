package database

import (
	"os"

	"go.mongodb.org/mongo-driver/bson"
)

func ProfileImage(userId, field string) bson.M {
	return bson.M{
		"$cond": bson.M{
			"if": bson.M{
				"$eq": []any{field, userId},
			},
			"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$profileImage"}},
			"else": bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$and": []bson.M{
							{"$ne": []any{field, userId}},
							{"$eq": []any{"$isProfileImageSafe", true}},
						},
					},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", "$profileImage"}},
					"else": nil,
				},
			},
		},
	}
}
