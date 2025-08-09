package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"log"
	"time"

	"github.com/segmentio/ksuid"
)

type BadgeServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Create(user, badge string, meta any) (*model.Badge, error)
	GetByUser(userID string) ([]*model.Badge, error)
	HasBadges(userID string, mustHave, mustNotHave []string) (bool, error)
}

type BadgeService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewBadgeService(data data.DataInterface) BadgeServiceInterface {
	return &BadgeService{
		data: data,
	}
}
func (s *BadgeService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *BadgeService) Create(user, badge string, meta any) (*model.Badge, error) {
	b := &model.Badge{
		ID:        ksuid.New().String(),
		User:      user,
		Badge:     badge,
		CreatedAt: time.Now(),
		Meta:      meta,
	}
	if err := s.data.Badge().Create(b); err != nil {
		return nil, err
	}
	go func() {
		err := s.svc.Feed().Create(model.FeedItemDB{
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

func (s *BadgeService) GetByUser(userID string) ([]*model.Badge, error) {
	return s.data.Badge().GetByUser(userID)
}

func (s *BadgeService) HasBadges(userID string, mustHave, mustNotHave []string) (bool, error) {
	return s.data.Badge().HasBadges(userID, mustHave, mustNotHave)
}
