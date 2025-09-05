package database

import (
	"os"
	"testing"

	"github.com/stretchr/testify/assert"
	"go.mongodb.org/mongo-driver/bson"
)

func TestProfileImage(t *testing.T) {
	// Set a dummy S3 URL for test
	os.Setenv("S3_PUBLIC_URL", "https://s3.example.com")

	result := ProfileImage("user123", "userId", "profileImage", "isProfileImageSafe")

	assert.IsType(t, bson.M{}, result)
	assert.Contains(t, result, "$cond")
	cond := result["$cond"].(bson.M)
	assert.Contains(t, cond, "if")
	assert.Contains(t, cond, "then")
	assert.Contains(t, cond, "else")
}

func TestAge(t *testing.T) {
	result := Age("birthdate")

	assert.IsType(t, bson.M{}, result)
	assert.Contains(t, result, "$dateDiff")
	dateDiff := result["$dateDiff"].(bson.M)
	assert.Equal(t, "birthdate", dateDiff["startDate"])
	assert.Equal(t, "$$NOW", dateDiff["endDate"])
	assert.Equal(t, "year", dateDiff["unit"])
}
