package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type FeedServiceInterface interface {
	SetSvc(svc ServiceInterface)
	List(ctx context.Context, userId string, before string, after string, limit int) ([]model.FeedItemResponse, error)
	Count(ctx context.Context, userId string, after string) (int64, error)
	Create(ctx context.Context, feedItem model.FeedItemDB) error
}

type FeedService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewFeedService(data data.DataInterface) FeedServiceInterface {
	return &FeedService{
		data: data,
	}
}
func (s *FeedService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *FeedService) Create(ctx context.Context, feedItem model.FeedItemDB) error {
	return s.data.Feed().Create(ctx, feedItem)
}

func (s *FeedService) List(ctx context.Context, userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	return s.data.Feed().List(ctx, userId, before, after, limit)
}

func (s *FeedService) Count(ctx context.Context, userId string, after string) (int64, error) {
	return s.data.Feed().Count(ctx, userId, after)
}
