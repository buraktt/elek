package service

import (
	"context"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"fmt"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

// MockServiceInterface is a mock of ServiceInterface
type MockServiceInterface struct {
	mock.Mock
}

func (m *MockServiceInterface) User() UserServiceInterface {
	args := m.Called()
	return args.Get(0).(UserServiceInterface)
}
func (m *MockServiceInterface) Vote() VoteServiceInterface {
	args := m.Called()
	return args.Get(0).(VoteServiceInterface)
}
func (m *MockServiceInterface) Question() QuestionServiceInterface {
	args := m.Called()
	return args.Get(0).(QuestionServiceInterface)
}
func (m *MockServiceInterface) Category() CategoryServiceInterface {
	args := m.Called()
	return args.Get(0).(CategoryServiceInterface)
}
func (m *MockServiceInterface) Following() FollowingServiceInterface {
	args := m.Called()
	return args.Get(0).(FollowingServiceInterface)
}
func (m *MockServiceInterface) Reaction() ReactionServiceInterface {
	args := m.Called()
	return args.Get(0).(ReactionServiceInterface)
}
func (m *MockServiceInterface) Comment() CommentServiceInterface {
	args := m.Called()
	return args.Get(0).(CommentServiceInterface)
}
func (m *MockServiceInterface) Feed() FeedServiceInterface {
	args := m.Called()
	return args.Get(0).(FeedServiceInterface)
}
func (m *MockServiceInterface) Badge() BadgeServiceInterface {
	args := m.Called()
	return args.Get(0).(BadgeServiceInterface)
}
func (m *MockServiceInterface) Chat() ChatServiceInterface {
	args := m.Called()
	return args.Get(0).(ChatServiceInterface)
}
func (m *MockServiceInterface) BlockedUser() BlockedUserServiceInterface {
	args := m.Called()
	return args.Get(0).(BlockedUserServiceInterface)
}
func (m *MockServiceInterface) Cache() CacheServiceInterface {
	args := m.Called()
	return args.Get(0).(CacheServiceInterface)
}
func (m *MockServiceInterface) Identity() IdentityServiceInterface {
	args := m.Called()
	return args.Get(0).(IdentityServiceInterface)
}
func (m *MockServiceInterface) RefreshToken() RefreshTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(RefreshTokenServiceInterface)
}
func (m *MockServiceInterface) Publisher() PublisherServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(PublisherServiceInterface)
}
func (m *MockServiceInterface) Consumer() ConsumerServiceInterface {
	args := m.Called()
	if args.Get(0) == nil {
		return nil
	}
	return args.Get(0).(ConsumerServiceInterface)
}

func (m *MockServiceInterface) Email() EmailServiceInterface {
	args := m.Called()
	return args.Get(0).(EmailServiceInterface)
}
func (m *MockServiceInterface) Image() ImageServiceInterface {
	args := m.Called()
	return args.Get(0).(ImageServiceInterface)
}
func (m *MockServiceInterface) S3() S3ServiceInterface {
	args := m.Called()
	return args.Get(0).(S3ServiceInterface)
}
func (m *MockServiceInterface) Qdrant() QdrantServiceInterface {
	args := m.Called()
	return args.Get(0).(QdrantServiceInterface)
}
func (m *MockServiceInterface) DeviceToken() DeviceTokenServiceInterface {
	args := m.Called()
	return args.Get(0).(DeviceTokenServiceInterface)
}
func (m *MockServiceInterface) Notification() NotificationServiceInterface {
	args := m.Called()
	return args.Get(0).(NotificationServiceInterface)
}

// MockBadgeServiceInterface is a mock of BadgeServiceInterface
type MockBadgeServiceInterface struct {
	mock.Mock
}

func (m *MockBadgeServiceInterface) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}
func (m *MockBadgeServiceInterface) Create(ctx context.Context, user, badge string, meta any, expiresAt *time.Time) (*model.Badge, error) {
	args := m.Called(ctx, user, badge, meta)
	return args.Get(0).(*model.Badge), args.Error(1)
}
func (m *MockBadgeServiceInterface) GetByUser(ctx context.Context, userID string) ([]*model.UserBadgeResponse, error) {
	args := m.Called(ctx, userID)
	return args.Get(0).([]*model.UserBadgeResponse), args.Error(1)
}
func (m *MockBadgeServiceInterface) HasBadges(ctx context.Context, userID string, mustHave, mustNotHave []string) (bool, error) {
	args := m.Called(ctx, userID, mustHave, mustNotHave)
	return args.Bool(0), args.Error(1)
}

// MockCacheServiceInterface is a mock of CacheServiceInterface
type MockCacheServiceInterface struct {
	mock.Mock
}

func (m *MockCacheServiceInterface) Get(ctx context.Context, key string) (string, error) {
	args := m.Called(ctx, key)
	return args.String(0), args.Error(1)
}
func (m *MockCacheServiceInterface) Set(ctx context.Context, key string, value any, expiration time.Duration) error {
	args := m.Called(ctx, key, value, expiration)
	return args.Error(0)
}
func (m *MockCacheServiceInterface) Incr(ctx context.Context, key string) (int64, error) {
	args := m.Called(ctx, key)
	return args.Get(0).(int64), args.Error(1)
}
func (m *MockCacheServiceInterface) Expire(ctx context.Context, key string, expiration time.Duration) error {
	args := m.Called(ctx, key, expiration)
	return args.Error(0)
}
func (m *MockCacheServiceInterface) Delete(ctx context.Context, key string) error {
	args := m.Called(ctx, key)
	return args.Error(0)
}
func (m *MockCacheServiceInterface) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

// MockUserServiceInterface is a mock of UserServiceInterface
type MockUserServiceInterface struct {
	mock.Mock
}

func (m *MockUserServiceInterface) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}
func (m *MockUserServiceInterface) Register(ctx context.Context, email string) (string, error) {
	args := m.Called(ctx, email)
	return args.String(0), args.Error(1)
}
func (m *MockUserServiceInterface) LoginWithEmail(ctx context.Context, email, password string, userAgent string) (string, string, error) {
	args := m.Called(ctx, email, password, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}
func (m *MockUserServiceInterface) LoginWithGoogle(ctx context.Context, idToken string, userAgent string) (string, string, error) {
	args := m.Called(ctx, idToken, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}
func (m *MockUserServiceInterface) LoginWithApple(ctx context.Context, idToken, authorizationCode string, userAgent string) (string, string, error) {
	args := m.Called(ctx, idToken, authorizationCode, userAgent)
	return args.String(0), args.String(1), args.Error(2)
}
func (m *MockUserServiceInterface) RefreshAccessToken(ctx context.Context, refreshToken string) (string, error) {
	args := m.Called(ctx, refreshToken)
	return args.String(0), args.Error(1)
}
func (m *MockUserServiceInterface) GetMe(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserServiceInterface) GetUserByID(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserServiceInterface) UpdateCategories(ctx context.Context, userId string, categories []string, isOnboarding bool) (model.MeResponse, error) {
	args := m.Called(ctx, userId, categories, isOnboarding)
	return args.Get(0).(model.MeResponse), args.Error(1)
}
func (m *MockUserServiceInterface) UpdateInfo(ctx context.Context, userId, name string, birthdate time.Time) (model.MeResponse, error) {
	args := m.Called(ctx, userId, name, birthdate)
	return args.Get(0).(model.MeResponse), args.Error(1)
}
func (m *MockUserServiceInterface) UpdateCommunicationSettings(ctx context.Context, userId string, chatThreshold int, notifyOnPublish, notifyOnFollow, notifyOnReply bool, isOnboarding bool) (model.MeResponse, error) {
	args := m.Called(ctx, userId, chatThreshold, notifyOnPublish, notifyOnFollow, notifyOnReply, isOnboarding)
	return args.Get(0).(model.MeResponse), args.Error(1)
}
func (m *MockUserServiceInterface) IncrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserServiceInterface) DecrementLikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserServiceInterface) IncrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserServiceInterface) DecrementDislikes(ctx context.Context, id string) (*model.User, error) {
	args := m.Called(ctx, id)
	return args.Get(0).(*model.User), args.Error(1)
}
func (m *MockUserServiceInterface) UploadImage(ctx context.Context, userId string) (string, string, error) {
	args := m.Called(ctx, userId)
	return args.String(0), args.String(1), args.Error(2)
}
func (m *MockUserServiceInterface) FinalizeUploadImage(ctx context.Context, userId, imageId string) (string, bool, error) {
	args := m.Called(ctx, userId, imageId)
	return args.String(0), args.Bool(1), args.Error(2)
}
func (m *MockUserServiceInterface) RemoveProfileImage(ctx context.Context, userId string) error {
	args := m.Called(ctx, userId)
	return args.Error(0)
}
func (m *MockUserServiceInterface) GetUser(ctx context.Context, id string, currentUserId string) (*model.UserProfile, error) {
	args := m.Called(ctx, id, currentUserId)
	return args.Get(0).(*model.UserProfile), args.Error(1)
}
func (m *MockUserServiceInterface) GetSimilarUsers(ctx context.Context, userId string, limit uint64) ([]*model.UserResponse, error) {
	args := m.Called(ctx, userId, limit)
	return args.Get(0).([]*model.UserResponse), args.Error(1)
}
func (m *MockUserServiceInterface) GetQuestionFiltersByUser(ctx context.Context, userID string) ([]string, []string, error) {
	args := m.Called(ctx, userID)
	return args.Get(0).([]string), args.Get(1).([]string), args.Error(2)
}
func (m *MockUserServiceInterface) DeleteAccount(ctx context.Context, userId string) error {
	args := m.Called(ctx, userId)
	return args.Error(0)
}

type QuestionServiceTestSuite struct {
	suite.Suite
	questionService  QuestionServiceInterface
	mockData         *datamocks.MockData
	mockQuestionRepo *datamocks.MockQuestionRepository
	mockUserRepo     *datamocks.MockUserRepository
	mockSvc          *MockServiceInterface
	mockBadgeSvc     *MockBadgeServiceInterface
	mockCacheSvc     *MockCacheServiceInterface
	mockUserService  *MockUserServiceInterface
}

func (suite *QuestionServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockQuestionRepo = new(datamocks.MockQuestionRepository)
	suite.mockUserRepo = new(datamocks.MockUserRepository)
	suite.mockSvc = new(MockServiceInterface)
	suite.mockBadgeSvc = new(MockBadgeServiceInterface)
	suite.mockCacheSvc = new(MockCacheServiceInterface)
	suite.mockUserService = new(MockUserServiceInterface)

	suite.mockData.On("Question").Return(suite.mockQuestionRepo)
	suite.mockData.On("User").Return(suite.mockUserRepo)

	suite.questionService = NewQuestionService(suite.mockData)
	suite.questionService.SetSvc(suite.mockSvc)

	suite.mockSvc.On("Badge").Return(suite.mockBadgeSvc)
	suite.mockSvc.On("Cache").Return(suite.mockCacheSvc)
	suite.mockSvc.On("User").Return(suite.mockUserService)
}

func (suite *QuestionServiceTestSuite) TestGetQuestion_Success() {
	ctx := context.WithValue(context.Background(), model.UserIDKey, "user-1")
	expectedQuestion := &model.MyQuestion{Text: "Test Question"}
	suite.mockQuestionRepo.On("GetMyQuestion", ctx, "q-1", "user-1").Return(expectedQuestion, nil)

	q, err := suite.questionService.GetQuestion(ctx, "q-1")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedQuestion, q)
	suite.mockQuestionRepo.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_Success() {
	userId := "user-1"
	cacheKey := fmt.Sprintf(model.UserVoteCountCacheKey, userId)

	suite.mockBadgeSvc.On("HasBadges", mock.Anything, userId, mock.Anything, mock.Anything).Return(true, nil)
	suite.mockCacheSvc.On("Get", mock.Anything, cacheKey).Return("0", nil)

	suite.mockUserService.On("GetQuestionFiltersByUser", mock.Anything, userId).Return([]string{"cat-1"}, []string{}, nil)

	expectedQuestion := &model.Question{Text: "Next Question"}
	suite.mockQuestionRepo.On("GetNextQuestion", mock.Anything, userId, "cat-1", []string{}).Return(expectedQuestion, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), userId)

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedQuestion, q)
	suite.mockQuestionRepo.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_NoCategories() {
	userId := "user-1"
	cacheKey := fmt.Sprintf(model.UserVoteCountCacheKey, userId)

	suite.mockBadgeSvc.On("HasBadges", mock.Anything, userId, mock.Anything, mock.Anything).Return(true, nil)
	suite.mockCacheSvc.On("Get", mock.Anything, cacheKey).Return("0", nil)

	suite.mockUserService.On("GetQuestionFiltersByUser", mock.Anything, userId).Return([]string{}, []string{}, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), userId)

	assert.NoError(suite.T(), err)
	assert.Nil(suite.T(), q)
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_NoMoreQuestions() {
	userId := "user-1"
	cacheKey := fmt.Sprintf(model.UserVoteCountCacheKey, userId)

	suite.mockBadgeSvc.On("HasBadges", mock.Anything, userId, mock.Anything, mock.Anything).Return(true, nil)
	suite.mockCacheSvc.On("Get", mock.Anything, cacheKey).Return("0", nil)

	suite.mockUserService.On("GetQuestionFiltersByUser", mock.Anything, userId).Return([]string{"cat-1", "cat-2"}, []string{}, nil)
	suite.mockQuestionRepo.On("GetNextQuestion", mock.Anything, userId, mock.AnythingOfType("string"), []string{}).Return(nil, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), userId)

	assert.NoError(suite.T(), err)
	assert.Nil(suite.T(), q)
	// we expect it to be called twice, once for each category
	suite.mockQuestionRepo.AssertNumberOfCalls(suite.T(), "GetNextQuestion", 2)
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_BlockedByBadge() {
	suite.mockBadgeSvc.On("HasBadges", mock.Anything, "user-1", mock.Anything, mock.Anything).Return(false, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), "user-1")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), model.ErrBadge, err)
	assert.Nil(suite.T(), q)
	suite.mockBadgeSvc.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetNextQuestion_VoteLimitReached() {
	userId := "user-1"
	cacheKey := fmt.Sprintf(model.UserVoteCountCacheKey, userId)

	suite.mockBadgeSvc.On("HasBadges", mock.Anything, userId, mock.Anything, []string{model.BadgeVoteNotAllowed}).Return(true, nil)
	suite.mockCacheSvc.On("Get", mock.Anything, cacheKey).Return("30", nil)
	suite.mockBadgeSvc.On("HasBadges", mock.Anything, userId, []string{model.BadgeModerator}, mock.Anything).Return(false, nil)

	q, err := suite.questionService.GetNextQuestion(context.Background(), userId)

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), model.ErrBadge, err)
	assert.Nil(suite.T(), q)
	suite.mockBadgeSvc.AssertExpectations(suite.T())
}

func (suite *QuestionServiceTestSuite) TestGetQuestion_NotVoted() {
	ctx := context.WithValue(context.Background(), model.UserIDKey, "user-1")
	suite.mockQuestionRepo.On("GetMyQuestion", ctx, "q-1", "user-1").Return(nil, nil)

	_, err := suite.questionService.GetQuestion(ctx, "q-1")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "NOT_VOTED", err.Error())
	suite.mockQuestionRepo.AssertExpectations(suite.T())
}

func TestQuestionService(t *testing.T) {
	suite.Run(t, new(QuestionServiceTestSuite))
}
