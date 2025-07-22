package comment

import (
	"context"
	"elek/api/database"
	"elek/api/user"
	"testing"

	"github.com/stretchr/testify/assert"
	"go.mongodb.org/mongo-driver/bson"
)

func TestCommentRepository(t *testing.T) {
	db := database.NewInMemoryDB()

	repo := NewRepository(db)

	t.Run("List", func(t *testing.T) {
		userCollection := db.Collection("users")
		userToInsert := &user.User{
			ID:                 "1",
			Name:               "test",
			IsProfileImageSafe: true,
			ProfileImage:       "https://example.com/image.jpg",
		}
		_, err := userCollection.InsertOne(context.Background(), userToInsert)
		assert.NoError(t, err)

		commentToInsert := &Comment{
			Type:      "question",
			Parent:    "123",
			CreatedBy: "1",
		}
		commentToInsert.BeforeCreate()

		err = repo.Create(context.Background(), commentToInsert)
		assert.NoError(t, err)

		comments, err := repo.List(context.Background(), "question", "123", "", 10)
		assert.NoError(t, err)

		assert.Len(t, comments, 1)
		assert.Equal(t, "test", comments[0].Name)
		assert.Equal(t, "https://example.com/image.jpg", *comments[0].ProfileImage)

		// cleanup
		_, err = db.Collection("comments").DeleteOne(context.Background(), bson.M{"_id": commentToInsert.ID})
		assert.NoError(t, err)
		_, err = db.Collection("users").DeleteOne(context.Background(), bson.M{"_id": "1"})
		assert.NoError(t, err)
	})
}
