package comment

import (
	"context"
	"elek/api/feed"
	"elek/api/user"
	"elek/api/vote"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"go.mongodb.org/mongo-driver/bson"
)

type mockUserRepository struct{}

func (m *mockUserRepository) FindByID(id string) (*user.User, error) {
	return &user.User{
		ID:           "1",
		Name:         "test",
		ProfileImage: "test_image",
	}, nil
}

func (m *mockUserRepository) Create(user *user.User) (string, error) {
	return "", nil
}

func (m *mockUserRepository) UpdateCategories(userId string, categories []user.UserCategory) (user.User, error) {
	return user.User{}, nil
}

func (m *mockUserRepository) UpdateInfo(userId, name string, birthdate time.Time, orientation user.Orientation) (user.User, error) {
	return user.User{}, nil
}

func (m *mockUserRepository) FindAndUpdate(userId string, updates bson.M) (*user.User, error) {
	return nil, nil
}

func (m *mockUserRepository) IncrementLikes(id string) (*user.User, error) {
	return nil, nil
}

func (m *mockUserRepository) DecrementLikes(id string) (*user.User, error) {
	return nil, nil
}

func (m *mockUserRepository) IncrementDislikes(id string) (*user.User, error) {
	return nil, nil
}

func (m *mockUserRepository) DecrementDislikes(id string) (*user.User, error) {
	return nil, nil
}

func (m *mockUserRepository) RemoveProfileImage(userId string) error {
	return nil
}

func (m *mockUserRepository) GetUserProfile(id string, currentUserId string) (*user.UserResponse, error) {
	return nil, nil
}

type mockVoteRepository struct{}

func (m *mockVoteRepository) FindByUserAndQuestion(userID, questionID string) (*vote.Vote, error) {
	return &vote.Vote{
		Choice: "A",
	}, nil
}

func (m *mockVoteRepository) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	return nil
}

func (m *mockVoteRepository) GetMyVotes(userId string, before string, limit int) ([]vote.MyVote, error) {
	return nil, nil
}

func (m *mockVoteRepository) GetVoters(choiceId string, before string, after string, limit int) ([]vote.VoteWithVoter, error) {
	return nil, nil
}

type mockFeedService struct{}

func (m *mockFeedService) Create(feedItem feed.FeedItemDB) error {
	return nil
}

func (m *mockFeedService) List(userId string, before string, after string, limit int) ([]feed.FeedItemResponse, error) {
	return nil, nil
}

type mockCommentRepository struct{}

func (m *mockCommentRepository) Create(ctx context.Context, comment *Comment) error {
	return nil
}

func (m *mockCommentRepository) List(ctx context.Context, commentType Type, parent string, before string, limit int) ([]*Comment, error) {
	return nil, nil
}

func (m *mockCommentRepository) IncrementCommentCount(ctx context.Context, commentType Type, parentId string) error {
	return nil
}

func (m *mockCommentRepository) IncrementLikes(ctx context.Context, id string) (*Comment, error) {
	return nil, nil
}

func (m *mockCommentRepository) IncrementDislikes(ctx context.Context, id string) (*Comment, error) {
	return nil, nil
}

func (m *mockCommentRepository) DecrementLikes(ctx context.Context, id string) (*Comment, error) {
	return nil, nil
}

func (m *mockCommentRepository) DecrementDislikes(ctx context.Context, id string) (*Comment, error) {
	return nil, nil
}

func TestCreateComment_Service(t *testing.T) {
	s := NewService(&mockCommentRepository{}, &mockVoteRepository{}, &mockUserRepository{}, &mockFeedService{})

	comment, err := s.Create(context.Background(), QuestionType, "123", "test comment", "1")

	assert.NoError(t, err)
	assert.Equal(t, "test", comment.Name)
	assert.Equal(t, "/test_image", *comment.ProfileImage)
}
