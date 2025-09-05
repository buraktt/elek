package votehandler

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"

	"github.com/stretchr/testify/mock"
)

// MockService is a mock type for the ServiceInterface
type MockService struct {
	mock.Mock
}

func (m *MockService) Badge() service.BadgeServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BadgeServiceInterface)
}

func (m *MockService) User() service.UserServiceInterface {
	args := m.Called()
	return args.Get(0).(service.UserServiceInterface)
}

func (m *MockService) Category() service.CategoryServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CategoryServiceInterface)
}

func (m *MockService) Following() service.FollowingServiceInterface {
	args := m.Called()
	return args.Get(0).(service.FollowingServiceInterface)
}

func (m *MockService) Question() service.QuestionServiceInterface {
	args := m.Called()
	return args.Get(0).(service.QuestionServiceInterface)
}

func (m *MockService) Vote() service.VoteServiceInterface {
	args := m.Called()
	return args.Get(0).(service.VoteServiceInterface)
}

func (m *MockService) BlockedUser() service.BlockedUserServiceInterface {
	args := m.Called()
	return args.Get(0).(service.BlockedUserServiceInterface)
}

func (m *MockService) Feed() service.FeedServiceInterface {
	args := m.Called()
	return args.Get(0).(service.FeedServiceInterface)
}

func (m *MockService) Comment() service.CommentServiceInterface {
	args := m.Called()
	return args.Get(0).(service.CommentServiceInterface)
}

func (m *MockService) Reaction() service.ReactionServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ReactionServiceInterface)
}

func (m *MockService) Chat() service.ChatServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ChatServiceInterface)
}

func (m *MockService) Identity() service.IdentityServiceInterface {
	args := m.Called()
	return args.Get(0).(service.IdentityServiceInterface)
}

func (m *MockService) Consumer() service.ConsumerServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ConsumerServiceInterface)
}

func (m *MockService) Publisher() service.PublisherServiceInterface {
	args := m.Called()
	return args.Get(0).(service.PublisherServiceInterface)
}

func (m *MockService) Email() service.EmailServiceInterface {
	args := m.Called()
	return args.Get(0).(service.EmailServiceInterface)
}

func (m *MockService) RefreshToken() service.RefreshTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(service.RefreshTokenServiceInterface)
}

func (m *MockService) S3() service.S3ServiceInterface {
	args := m.Called()
	return args.Get(0).(service.S3ServiceInterface)
}

func (m *MockService) Qdrant() service.QdrantServiceInterface {
	args := m.Called()
	return args.Get(0).(service.QdrantServiceInterface)
}

func (m *MockService) Image() service.ImageServiceInterface {
	args := m.Called()
	return args.Get(0).(service.ImageServiceInterface)
}

func (m *MockService) Cache() service.CacheServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(service.CacheServiceInterface)
}

func (m *MockService) DeviceToken() service.DeviceTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(service.DeviceTokenServiceInterface)
}

func (m *MockService) Notification() service.NotificationServiceInterface {
	args := m.Called()
	return args.Get(0).(service.NotificationServiceInterface)
}

// MockVoteService is a mock type for the VoteServiceInterface
type MockVoteService struct {
	mock.Mock
}

func (m *MockVoteService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockVoteService) SaveVote(ctx context.Context, userId string, questionId string, choiceId string) error {
	args := m.Called(ctx, userId, questionId, choiceId)
	return args.Error(0)
}

func (m *MockVoteService) GetMyVotes(ctx context.Context, userId string, before string, limit int) ([]model.MyVote, error) {
	args := m.Called(ctx, userId, before, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.MyVote), args.Error(1)
}

func (m *MockVoteService) GetVoters(ctx context.Context, userId, choiceId string, before string, after string, limit int) ([]model.VoteWithVoter, error) {
	args := m.Called(ctx, userId, choiceId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.VoteWithVoter), args.Error(1)
}

func (m *MockVoteService) FindByUserAndQuestion(ctx context.Context, userId string, questionId string) (*model.Vote, error) {
	args := m.Called(ctx, userId, questionId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Vote), args.Error(1)
}

func (m *MockVoteService) GetSimilarity(ctx context.Context, currentUserId string, userId string) (*model.SimilarityResponse, error) {
	args := m.Called(ctx, currentUserId, userId)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.SimilarityResponse), args.Error(1)
}
