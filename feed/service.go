package feed

import "elek/api/pkg/model"

type FeedService interface {
	List(userId string, before string, after string, limit int) ([]model.FeedItemResponse, error)
	Create(feedItem model.FeedItemDB) error
}

type feedService struct {
	repository FeedRepository
}

func NewService(repository FeedRepository) FeedService {
	return &feedService{
		repository: repository,
	}
}

func (s *feedService) Create(feedItem model.FeedItemDB) error {
	return s.repository.Create(feedItem)
}

func (s *feedService) List(userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	return s.repository.List(userId, before, after, limit)
}
