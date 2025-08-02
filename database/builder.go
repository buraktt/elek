package database

import (
	"os"

	"go.mongodb.org/mongo-driver/bson"
)

func ProfileImage(userId, idField, profileImageField, isProfileImageSafeField string) bson.M {
	return bson.M{
		"$cond": bson.M{
			"if": bson.M{
				"$eq": []any{idField, userId},
			},
			"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", profileImageField}},
			"else": bson.M{
				"$cond": bson.M{
					"if": bson.M{
						"$and": []bson.M{
							{"$ne": []any{idField, userId}},
							{"$eq": []any{isProfileImageSafeField, true}},
						},
					},
					"then": bson.M{"$concat": []string{os.Getenv("S3_PUBLIC_URL"), "/", profileImageField}},
					"else": nil,
				},
			},
		},
	}
}

func Age(birthdateField string) bson.M {
	return bson.M{
		"$dateDiff": bson.M{
			"startDate": birthdateField,
			"endDate":   "$$NOW",
			"unit":      "year",
		},
	}
}
