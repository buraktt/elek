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
	cacheKey := fmt.Sprintf("user:%s:badges", userID)
	ctx := context.Background()

	// Try to get from cache
	cachedBadges, err := s.svc.Cache().Get(ctx, cacheKey)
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
		s.svc.Cache().Set(ctx, cacheKey, serializedBadges, time.Hour*24)
	}

	return badges, nil
}

func (s *BadgeService) HasBadges(userID string, mustHave, mustNotHave []string) (bool, error) {
	badges, err := s.GetByUser(userID)
	if err != nil {
		return false, err
	}

	activeBadges := make(map[string]bool)
	for _, b := range badges {
		if b.ExpiresAt == nil || b.ExpiresAt.After(time.Now()) {
			activeBadges[b.Badge] = true
		}
	}

	if len(mustHave) > 0 {
		foundMustHave := false
		for _, badgeName := range mustHave {
			if activeBadges[badgeName] {
				foundMustHave = true
				break
			}
		}
		if !foundMustHave {
			return false, nil
		}
	}

	if len(mustNotHave) > 0 {
		for _, badgeName := range mustNotHave {
			if activeBadges[badgeName] {
				return false, nil
			}
		}
	}

	return true, nil
}
