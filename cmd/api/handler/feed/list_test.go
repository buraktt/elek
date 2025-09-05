package feedhandler

import (
	"context"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type MockFeedService struct {
	mock.Mock
}

func (m *MockFeedService) SetSvc(svc service.ServiceInterface) {
	m.Called(svc)
}

func (m *MockFeedService) List(ctx context.Context, userId string, before string, after string, limit int) ([]model.FeedItemResponse, error) {
	args := m.Called(ctx, userId, before, after, limit)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]model.FeedItemResponse), args.Error(1)
}

func (m *MockFeedService) Create(ctx context.Context, feedItem model.FeedItemDB) error {
	args := m.Called(ctx, feedItem)
	return args.Error(0)
}

func (m *MockFeedService) Count(ctx context.Context, userId string, after string) (int64, error) {
	args := m.Called(ctx, userId, after)
	return args.Get(0).(int64), args.Error(1)
}

type ListFeedHandlerTestSuite struct {
	suite.Suite
	handler      FeedHandlerInterface
	mockService  *MockService
	mockFeedSvc  *MockFeedService
	mockCacheSvc *MockCacheService
}

func (suite *ListFeedHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockFeedSvc = new(MockFeedService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Feed").Return(suite.mockFeedSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *ListFeedHandlerTestSuite) TestList_Success() {
	expectedFeedItems := []model.FeedItemResponse{
		{
			Type:      "vote",
			Users:     []model.FeedUser{},
			CreatedAt: time.Date(1, time.January, 1, 0, 0, 0, 0, time.UTC),
		},
		{
			Type:      "comment",
			Users:     []model.FeedUser{},
			CreatedAt: time.Date(1, time.January, 1, 0, 0, 0, 0, time.UTC),
		},
	}
	suite.mockFeedSvc.On("List", mock.Anything, "user-1", "", "", 10).Return(expectedFeedItems, nil)

	req := httptest.NewRequest(http.MethodGet, "/feed", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualFeedItems []model.FeedItemResponse
	err := json.UnmarshalRead(rr.Body, &actualFeedItems)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedFeedItems, actualFeedItems)

	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func (suite *ListFeedHandlerTestSuite) TestList_Unauthorized() {
	req := httptest.NewRequest(http.MethodGet, "/feed", nil)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *ListFeedHandlerTestSuite) TestList_ServiceError() {
	suite.mockFeedSvc.On("List", mock.Anything, "user-1", "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/feed", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func (suite *ListFeedHandlerTestSuite) TestCount_Success() {
	suite.mockFeedSvc.On("Count", mock.Anything, "user-1", "2023-01-01").Return(int64(42), nil)

	req := httptest.NewRequest(http.MethodGet, "/feed/count?after=2023-01-01", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Count(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)
	assert.Equal(suite.T(), "application/json", rr.Header().Get("Content-Type"))

	var response map[string]int64
	err := json.Unmarshal(rr.Body.Bytes(), &response)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), int64(42), response["count"])
	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func (suite *ListFeedHandlerTestSuite) TestCount_Unauthorized() {
	req := httptest.NewRequest(http.MethodGet, "/feed/count?after=2023-01-01", nil)
	rr := httptest.NewRecorder()

	suite.handler.Count(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *ListFeedHandlerTestSuite) TestCount_MissingAfter() {
	req := httptest.NewRequest(http.MethodGet, "/feed/count", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Count(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *ListFeedHandlerTestSuite) TestCount_ServiceError() {
	suite.mockFeedSvc.On("Count", mock.Anything, "user-1", "2023-01-01").Return(int64(0), errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/feed/count?after=2023-01-01", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Count(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockFeedSvc.AssertExpectations(suite.T())
}

func TestListFeedHandler(t *testing.T) {
	suite.Run(t, new(ListFeedHandlerTestSuite))
}
