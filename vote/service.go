package vote

import (
	"elek/api/feed"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"log"
	"time"
)

type VoteService interface {
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error)
	GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error)
	FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error)
	GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error)
}

type voteService struct {
	repository    VoteRepository
	feedService   feed.FeedService
	qdrantService service.QdrantServiceInterface
}

func NewService(repository VoteRepository, feedService feed.FeedService, qdrantService service.QdrantServiceInterface) VoteService {
	return &voteService{
		repository:    repository,
		feedService:   feedService,
		qdrantService: qdrantService,
	}
}

func (s *voteService) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	err := s.repository.SaveVote(userId, questionId, categoryId, choiceId)
	if err != nil {
		return err
	}

	if choiceId != "" {
		go func() {
			s.feedService.Create(model.FeedItemDB{
				Type:      "vote",
				Entities:  []string{questionId, userId},
				Users:     []string{userId},
				CreatedAt: time.Now(),
				Question:  &questionId,
				Choice:    &choiceId,
			})
		}()
	}

	go func() {
		err := s.qdrantService.UpdateUserVector(userId, questionId, choiceId)
		if err != nil {
			log.Printf("failed to update user vector in qdrant: %v", err)
		}
	}()

	return nil
}

func (s *voteService) GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error) {
	return s.repository.GetMyVotes(userId, before, limit)
}

func (s *voteService) GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	return s.repository.GetVoters(userId, choiceId, before, after, limit)
}

func (s *voteService) FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error) {
	return s.repository.FindByUserAndQuestion(userId, questionId)
}

func (s *voteService) GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error) {
	return s.repository.GetSimilarity(currentUserId, userId)
}
