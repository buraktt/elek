package badge

import (
	"elek/api/pkg/model"
	"testing"

	"github.com/stretchr/testify/assert"
)

type FeedServiceMock struct{}

func (s *FeedServiceMock) Create(feedItem model.FeedItemDB) error {
	return nil
}

func (s *FeedServiceMock) List(userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	return nil, nil
}

func (s *FeedServiceMock) BlockUser(userID, blockedUserID string) error {
	return nil
}


func TestGetByUser_Service(t *testing.T) {
	s := NewService(&RepositoryMock{}, &FeedServiceMock{})

	userID := "user1"

	badges, err := s.GetByUser(userID)

	assert.NoError(t, err)
	assert.Len(t, badges, 1)

	badge := badges[0]
	assert.Equal(t, "badge1", badge.ID)
	assert.Equal(t, userID, badge.User)
}

func TestCreate_Service(t *testing.T) {
	s := NewService(&RepositoryMock{}, &FeedServiceMock{})

	userID := "user1"
	badgeName := "badge-name"

	badge, err := s.Create(userID, badgeName, nil)

	assert.NoError(t, err)
	assert.NotNil(t, badge)
	assert.Equal(t, userID, badge.User)
	assert.Equal(t, badgeName, badge.Badge)
}
