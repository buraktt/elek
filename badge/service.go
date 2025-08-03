package badge

import (
	"elek/api/pkg/model"
	"log"
	"time"

	"github.com/segmentio/ksuid"
)

type Service interface {
	Create(user, badge string, meta any) (*model.Badge, error)
	GetByUser(userID string) ([]*model.Badge, error)
}

type FeedService interface {
	List(userId string, before string, after string, limit int) ([]model.FeedItemResponse, error)
	Create(feedItem model.FeedItemDB) error
}

type service struct {
	repository  Repository
	feedService FeedService
}

func NewService(repository Repository, feedService FeedService) Service {
	return &service{
		repository:  repository,
		feedService: feedService,
	}
}

func (s *service) Create(user, badge string, meta any) (*model.Badge, error) {
	b := &model.Badge{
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
		err := s.feedService.Create(model.FeedItemDB{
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

func (s *service) GetByUser(userID string) ([]*model.Badge, error) {
	return s.repository.GetByUser(userID)
}
