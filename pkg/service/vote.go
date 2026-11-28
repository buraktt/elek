package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"fmt"
	"log"
	"sort"
	"strconv"
	"time"

	"go.mongodb.org/mongo-driver/bson"
)

type VoteServiceInterface interface {
	SetSvc(svc ServiceInterface)
	SaveVote(ctx context.Context, userId string, questionId string, choiceId string) error
	GetMyVotes(ctx context.Context, userId string, before string, limit int) ([]model.MyVote, error)
	GetVoters(ctx context.Context, userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error)
	FindByUserAndQuestion(ctx context.Context, userId string, questionId string) (*model.Vote, error)
	GetSimilarity(ctx context.Context, currentUserId string, userId string) (*model.SimilarityResponse, error)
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

func (s *VoteService) SaveVote(ctx context.Context, userId string, questionId string, choiceId string) error {
	err := s.data.Vote().SaveVote(ctx, userId, questionId, choiceId)
	if err != nil {
		return err
	}

	// Handle label logic in a goroutine
	if choiceId != "" {
		go func() {
			ctx := context.Background()
			question, err := s.data.Question().GetQuestion(ctx, questionId)
			if err != nil {
				log.Printf("failed to get question for label logic: %v", err)
				return
			}
			if question.Category == "label" {
				var selectedChoice *model.Choice
				for _, choice := range question.Choices {
					if choice.ID == choiceId {
						selectedChoice = &choice
						break
					}
				}
				if selectedChoice != nil && selectedChoice.Label != "" {
					_, err = s.data.User().FindAndUpdate(ctx, userId, bson.M{"$addToSet": bson.M{"labels": selectedChoice.Label}})
					if err != nil {
						log.Printf("failed to add label to user: %v", err)
					} else {
						// Clear user filter cache
						filtersCacheKey := fmt.Sprintf(model.UserFiltersCacheKey, userId)
						err = s.svc.Cache().Delete(ctx, filtersCacheKey)
						if err != nil {
							log.Printf("Failed to delete cache for user filters: %v", err)
						}
					}
				}
			}
		}()
	}

	go func() {
		ctx := context.Background()
		cacheKey := fmt.Sprintf(model.UserVoteCountCacheKey, userId)
		newCount, err := s.svc.Cache().Incr(ctx, cacheKey)
		if err != nil {
			log.Printf("failed to increment vote count for user %s: %v", userId, err)
			return
		}

		if newCount == 1 {
			_ = s.svc.Cache().Expire(ctx, cacheKey, 24*time.Hour)
		}
		log.Printf("User %s has voted %d times in the last 24 hours", userId, newCount)

		if newCount > model.DailyVoteLimit {
			hasUnlimited, err := s.svc.Badge().HasBadges(ctx, userId, []string{model.BadgeModerator}, nil)
			if err != nil {
				log.Printf("failed to check for unlimited votes badge for user %s: %v", userId, err)
				return
			}
			log.Printf("User %s has reached 10 votes in 24 hours, has unlimited: %v", userId, hasUnlimited)
			if !hasUnlimited {
				expiresAt := time.Now().Add(24 * time.Hour)
				_, err := s.svc.Badge().Create(ctx, userId, model.BadgeVoteNotAllowed, nil, &expiresAt)
				if err != nil {
					log.Printf("failed to create vote not allowed badge for user %s: %v", userId, err)
				}
			}
		}
	}()

	if choiceId != "" {
		go func() {
			ctx := context.Background()
			_ = s.svc.Feed().Create(ctx, model.FeedItemDB{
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
		ctx := context.Background()
		err := s.svc.Qdrant().UpdateUserVector(ctx, userId, questionId, choiceId)
		if err != nil {
			log.Printf("failed to update user vector in qdrant: %v", err)
		}
	}()

	return nil
}

func (s *VoteService) GetMyVotes(ctx context.Context, userId string, before string, limit int) ([]model.MyVote, error) {
	return s.data.Vote().GetMyVotes(ctx, userId, before, limit)
}

func (s *VoteService) GetVoters(ctx context.Context, userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	return s.data.Vote().GetVoters(ctx, userId, choiceId, before, after, limit)
}

func (s *VoteService) FindByUserAndQuestion(ctx context.Context, userId string, questionId string) (*model.Vote, error) {
	return s.data.Vote().FindByUserAndQuestion(ctx, userId, questionId)
}

func (s *VoteService) GetSimilarity(ctx context.Context, currentUserId string, userId string) (*model.SimilarityResponse, error) {
	// 1. Generate cache key
	ids := []string{currentUserId, userId}
	sort.Strings(ids)
	cacheKey := fmt.Sprintf(model.SimilarityCacheKey, ids[0], ids[1])

	// 2. Check cache
	cached, err := s.svc.Cache().Get(ctx, cacheKey)
	if err == nil {
		// Cache hit
		similarityValue, err := strconv.ParseFloat(cached, 64)
		if err == nil {
			return &model.SimilarityResponse{Similarity: similarityValue}, nil
		}
		// if parse fails, proceed to calculate
	}

	// 3. Cache miss, calculate similarity
	similarity, err := s.data.Vote().GetSimilarity(ctx, currentUserId, userId)
	if err != nil {
		return nil, err
	}

	// 4. Store in cache
	if similarity != nil {
		err = s.svc.Cache().Set(ctx, cacheKey, similarity.Similarity, 1*time.Hour)
		if err != nil {
			log.Printf("failed to cache similarity: %v", err)
		}
	}

	return similarity, nil
}
