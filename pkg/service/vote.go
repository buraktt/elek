package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"encoding/json"
	"fmt"
	"log"
	"sort"
	"time"
)

type VoteServiceInterface interface {
	SetSvc(svc ServiceInterface)
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error)
	GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error)
	FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error)
	GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error)
}

type VoteService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewVoteService(data data.DataInterface) VoteServiceInterface {
	return &VoteService{
		data: data,
	}
}
func (s *VoteService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *VoteService) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	err := s.data.Vote().SaveVote(userId, questionId, categoryId, choiceId)
	if err != nil {
		return err
	}

	if choiceId != "" {
		go func() {
			s.svc.Feed().Create(model.FeedItemDB{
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
		err := s.svc.Qdrant().UpdateUserVector(userId, questionId, choiceId)
		if err != nil {
			log.Printf("failed to update user vector in qdrant: %v", err)
		}
	}()

	return nil
}

func (s *VoteService) GetMyVotes(userId string, before string, limit int) ([]model.MyVote, error) {
	return s.data.Vote().GetMyVotes(userId, before, limit)
}

func (s *VoteService) GetVoters(userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	return s.data.Vote().GetVoters(userId, choiceId, before, after, limit)
}

func (s *VoteService) FindByUserAndQuestion(userId string, questionId string) (*model.Vote, error) {
	return s.data.Vote().FindByUserAndQuestion(userId, questionId)
}

func (s *VoteService) GetSimilarity(currentUserId string, userId string) (*model.SimilarityResponse, error) {
	// 1. Generate cache key
	ids := []string{currentUserId, userId}
	sort.Strings(ids)
	cacheKey := fmt.Sprintf("similarity:%s:%s", ids[0], ids[1])

	// 2. Check cache
	cached, err := s.svc.Cache().Get(context.Background(), cacheKey)
	if err == nil {
		// Cache hit
		var similarity model.SimilarityResponse
		err = json.Unmarshal([]byte(cached), &similarity)
		if err == nil {
			return &similarity, nil
		}
		// if json unmarshal fails, proceed to calculate
	}

	// 3. Cache miss, calculate similarity
	similarity, err := s.data.Vote().GetSimilarity(currentUserId, userId)
	if err != nil {
		return nil, err
	}

	// 4. Store in cache
	if similarity != nil {
		serialized, err := json.Marshal(similarity)
		if err == nil {
			err = s.svc.Cache().Set(context.Background(), cacheKey, serialized, 1*time.Hour)
			if err != nil {
				log.Printf("failed to cache similarity: %v", err)
			}
		}
	}

	return similarity, nil
}
