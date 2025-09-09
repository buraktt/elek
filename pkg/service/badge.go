package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"fmt"
	"log"
	"time"

	"github.com/segmentio/ksuid"
)

type BadgeServiceInterface interface {
	SetSvc(svc ServiceInterface)
	Create(ctx context.Context, user, badge string, meta any, expiresAt *time.Time) (*model.Badge, error)
	GetByUser(ctx context.Context, userID string) ([]*model.UserBadgeResponse, error)
	HasBadges(ctx context.Context, userID string, mustHave, mustNotHave []string) (bool, error)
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

func (s *BadgeService) Create(ctx context.Context, user, badge string, meta any, expiresAt *time.Time) (*model.Badge, error) {
	b := &model.Badge{
		ID:        ksuid.New().String(),
		User:      user,
		Badge:     badge,
		CreatedAt: time.Now(),
		Meta:      meta,
	}
	if expiresAt != nil {
		b.ExpiresAt = expiresAt
	}
	if err := s.data.Badge().Create(ctx, b); err != nil {
		return nil, err
	}
	go func() {
		ctx := context.Background()
		err := s.svc.Feed().Create(ctx, model.FeedItemDB{
			Type:     "badge",
			Entities: []string{user},
			Users:    []string{user},
			Meta:     map[string]any{"badge": badge},
		})
		if err != nil {
			log.Printf("Failed to create feed item for badge: %v", err)
		}
		cacheKey := fmt.Sprintf(model.UserBadgeCacheKey, user)
		err = s.svc.Cache().Delete(ctx, cacheKey)
		if err != nil {
			log.Printf("Failed to delete cache for user badges: %v", err)
		}
	}()
	return b, nil
}

func (s *BadgeService) GetByUser(ctx context.Context, userID string) ([]*model.UserBadgeResponse, error) {
	cacheKey := fmt.Sprintf(model.UserBadgeCacheKey, userID)

	// Try to get from cache
	cachedBadges, err := s.svc.Cache().Get(ctx, cacheKey)
	if err == nil {
		var badges []*model.UserBadgeResponse
		if err := json.Unmarshal([]byte(cachedBadges), &badges); err == nil {
			return badges, nil
		}
	}

	// Get from DB
	badges, err := s.data.Badge().GetByUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	cacheTime := time.Hour * 24

	// find the soonest expiring badge
	var soonest *model.UserBadgeResponse
	for _, b := range badges {
		if b.ExpiresAt != nil {
			if soonest == nil || (soonest.ExpiresAt != nil && b.ExpiresAt.Before(*soonest.ExpiresAt)) || soonest.ExpiresAt == nil {
				soonest = b
			}
		}
	}

	if soonest != nil && soonest.ExpiresAt != nil && soonest.ExpiresAt.After(time.Now()) {
		cacheTime = time.Until(*soonest.ExpiresAt)
	}

	serializedBadges, err := json.Marshal(badges)
	if err == nil {
		go func() {
			ctx := context.Background()
			err := s.svc.Cache().Set(ctx, cacheKey, serializedBadges, cacheTime)
			if err != nil {
				log.Printf("Failed to set cache for user badges: %v", err)
			}
		}()
	}

	return badges, nil
}

func (s *BadgeService) HasBadges(ctx context.Context, userID string, mustHave, mustNotHave []string) (bool, error) {
	badges, err := s.GetByUser(ctx, userID)
	if err != nil {
		return false, err
	}
	log.Printf("User %s badges: %+v", userID, badges)

	activeBadges := make(map[string]bool)
	for _, b := range badges {
		if b.ExpiresAt == nil || b.ExpiresAt.After(time.Now()) {
			activeBadges[b.Badge] = true
		}
	}
	log.Printf("User %s active badges: %+v", userID, activeBadges)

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
