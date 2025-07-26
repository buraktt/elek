package feed

type FeedService interface {
	List(userId string, before string, after string, limit int) ([]FeedItem, error)
	Create(feedItem FeedItem) error
}

type feedService struct {
	repository FeedRepository
}

func NewService(repository FeedRepository) FeedService {
	return &feedService{
		repository: repository,
	}
}

func (s *feedService) Create(feedItem FeedItem) error {
	return s.repository.Create(feedItem)
}

func (s *feedService) List(userId string, before string, after string, limit int) ([]FeedItem, error) {
	return s.repository.List(userId, before, after, limit)
}
