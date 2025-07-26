package feed

type FeedService interface {
	List(userId string, before string, after string, limit int) ([]FeedItemResponse, error)
	Create(feedItem FeedItemDB) error
}

type feedService struct {
	repository FeedRepository
}

func NewService(repository FeedRepository) FeedService {
	return &feedService{
		repository: repository,
	}
}

func (s *feedService) Create(feedItem FeedItemDB) error {
	return s.repository.Create(feedItem)
}

func (s *feedService) List(userId string, before string, after string, limit int) ([]FeedItemResponse, error) {
	return s.repository.List(userId, before, after, limit)
}
