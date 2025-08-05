package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
)

type FeedServiceInterface interface {
	SetSvc(svc ServiceInterface)
	List(userId string, before string, after string, limit int) ([]model.FeedItemResponse, error)
	Create(feedItem model.FeedItemDB) error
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

func (s *FeedService) Create(feedItem model.FeedItemDB) error {
	return s.data.Feed().Create(feedItem)
}

func (s *FeedService) List(userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	return s.data.Feed().List(userId, before, after, limit)
}
