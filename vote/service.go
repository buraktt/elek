package vote

import (
	"elek/api/feed"
	"time"

	"github.com/segmentio/ksuid"
)

type VoteService interface {
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]MyVote, error)
	GetVoters(choiceId string, before string, after string, limit int) ([]VoteWithVoter, error)
	FindByUserAndQuestion(userId string, questionId string) (*Vote, error)
}

type voteService struct {
	repository  VoteRepository
	feedService feed.FeedService
}

func NewService(repository VoteRepository, feedService feed.FeedService) VoteService {
	return &voteService{
		repository:  repository,
		feedService: feedService,
	}
}

func (s *voteService) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	err := s.repository.SaveVote(userId, questionId, categoryId, choiceId)
	if err != nil {
		return err
	}

	if choiceId != "" {
		go func() {
			s.feedService.Create(feed.FeedItem{
				ID:        ksuid.New().String(),
				Type:      "vote",
				Entities:  []string{questionId, userId},
				Users:     []feed.FeedUser{{ID: userId}},
				CreatedAt: time.Now(),
				Data:      map[string]any{},
				Question:  &questionId,
				Choice:    &choiceId,
			})
		}()
	}

	return nil
}

func (s *voteService) GetMyVotes(userId string, before string, limit int) ([]MyVote, error) {
	return s.repository.GetMyVotes(userId, before, limit)
}

func (s *voteService) GetVoters(choiceId string, before string, after string, limit int) ([]VoteWithVoter, error) {
	return s.repository.GetVoters(choiceId, before, after, limit)
}

func (s *voteService) FindByUserAndQuestion(userId string, questionId string) (*Vote, error) {
	return s.repository.FindByUserAndQuestion(userId, questionId)
}
