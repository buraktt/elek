package service

import (
	"context"
	"encoding/json"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"fmt"
	"log"
	"time"

	"github.com/segmentio/ksuid"
)

type BadgeServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Create(user, badge string, meta any) (*model.Badge, error)
	GetByUser(userID string) ([]*model.Badge, error)
	HasBadge(userID, badge string) (bool, error)
}

type BadgeService struct {
	data  data.DataInterface
	svc   ServiceInterface
	cache CacheServiceInterface
}

func NewBadgeService(data data.DataInterface, cache CacheServiceInterface) BadgeServiceInterface {
	return &BadgeService{
		data:  data,
		cache: cache,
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
	cacheKey := fmt.Sprintf("user:%s:badges", userID)
	ctx := context.Background()

	// Try to get from cache
	cachedBadges, err := s.cache.Get(ctx, cacheKey)
	if err == nil {
		var badges []*model.Badge
		if err := json.Unmarshal([]byte(cachedBadges), &badges); err == nil {
			return badges, nil
		}
	}

	// Get from DB
	badges, err := s.data.Badge().GetByUser(userID)
	if err != nil {
		return nil, err
	}

	// Cache the result
	serializedBadges, err := json.Marshal(badges)
	if err == nil {
		s.cache.Set(ctx, cacheKey, serializedBadges, time.Hour*24)
	}

	return badges, nil
}

func (s *BadgeService) HasBadge(userID, badge string) (bool, error) {
	badges, err := s.GetByUser(userID)
	if err != nil {
		return false, err
	}

	for _, b := range badges {
		if b.Badge == badge {
			return true, nil
		}
	}

	return false, nil
}
