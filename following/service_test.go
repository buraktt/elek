package following

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type mockFollowingRepository struct {
	mock.Mock
}

func (m *mockFollowingRepository) Follow(ctx context.Context, following *Following) error {
	args := m.Called(ctx, following)
	return args.Error(0)
}

func (m *mockFollowingRepository) Unfollow(ctx context.Context, user, parent primitive.ObjectID) error {
	args := m.Called(ctx, user, parent)
	return args.Error(0)
}

func TestFollowingService_Follow(t *testing.T) {
	repo := new(mockFollowingRepository)
	service := NewFollowingService(repo)

	user := primitive.NewObjectID()
	parent := primitive.NewObjectID()
	aType := FollowingTypeUser

	repo.On("Follow", mock.Anything, &Following{
		User:   user,
		Parent: parent,
		Type:   aType,
	}).Return(nil)

	err := service.Follow(context.Background(), user, parent, aType)

	assert.NoError(t, err)
	repo.AssertExpectations(t)
}

func TestFollowingService_Unfollow(t *testing.T) {
	repo := new(mockFollowingRepository)
	service := NewFollowingService(repo)

	user := primitive.NewObjectID()
	parent := primitive.NewObjectID()

	repo.On("Unfollow", mock.Anything, user, parent).Return(nil)

	err := service.Unfollow(context.Background(), user, parent)

	assert.NoError(t, err)
	repo.AssertExpectations(t)
}
