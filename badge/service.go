package badge

import (
	"log"
	"time"

	"elek/api/feed"

	"github.com/segmentio/ksuid"
)

type Service interface {
	Create(user, badge string, meta any) (*Badge, error)
	GetByUser(userID string) ([]*Badge, error)
}

type service struct {
	repository  Repository
	feedService feed.FeedService
}

func NewService(repository Repository, feedService feed.FeedService) Service {
	return &service{
		repository:  repository,
		feedService: feedService,
	}
}

func (s *service) Create(user, badge string, meta any) (*Badge, error) {
	b := &Badge{
		ID:        ksuid.New().String(),
		User:      user,
		Badge:     badge,
		CreatedAt: time.Now(),
		Meta:      meta,
	}
	if err := s.repository.Create(b); err != nil {
		return nil, err
	}
	go func() {
		err := s.feedService.Create(feed.FeedItemDB{
			Type:     "badge",
			Entities: []string{user},
			Users:    []string{user},
			Meta:     map[string]any{"badge": badge},
		})
		if err != nil {
			log.Printf("Failed to create feed item for badge: %v", err)
		}
	}()
	return b, nil
}

func (s *service) GetByUser(userID string) ([]*Badge, error) {
	return s.repository.GetByUser(userID)
}
