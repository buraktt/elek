package data

import (
	"testing"

	"go.mongodb.org/mongo-driver/mongo/integration/mtest"
)

func SetupWithDB(t *testing.T) *mtest.T {
	mt := mtest.New(t, mtest.NewOptions().ClientType(mtest.Mock))
	return mt
}
