package database

import (
	"context"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
)

func TestConnect(t *testing.T) {
	t.Run("invalid URI", func(t *testing.T) {
		// This should fail
		client, err := Connect("invalid://uri")
		assert.Error(t, err)
		assert.Nil(t, client)
	})

	t.Run("valid URI", func(t *testing.T) {
		// Assuming MongoDB is running on localhost:27017
		client, err := Connect("mongodb://localhost:27017")
		assert.NoError(t, err)
		assert.NotNil(t, client)

		// Test ping
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		err = client.Ping(ctx, nil)
		if err != nil {
			t.Skip("MongoDB not available for test")
		}
		assert.NoError(t, err)

		client.Disconnect(ctx)
	})
}

func TestNewInMemoryDB(t *testing.T) {
	// This assumes MongoDB is running on localhost:27017
	db := NewInMemoryDB()
	assert.NotNil(t, db)
	assert.Equal(t, "test_db", db.Name())
}
