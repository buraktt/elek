package votehandler

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type SimilarityHandlerTestSuite struct {
	suite.Suite
	handler     VoteHandlerInterface
	mockService *MockService
	mockVoteSvc *MockVoteService
}

func (suite *SimilarityHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockVoteSvc = new(MockVoteService)
	suite.mockService.On("Vote").Return(suite.mockVoteSvc)
	suite.handler = New(suite.mockService)
}

func (suite *SimilarityHandlerTestSuite) TestSimilarity_Success() {
	expectedSimilarity := &model.SimilarityResponse{Similarity: 0.5}
	suite.mockVoteSvc.On("GetSimilarity", mock.Anything, "user-1", "user-2").Return(expectedSimilarity, nil)

	req := httptest.NewRequest(http.MethodGet, "/vote/user-2/similarity", nil)
	req.SetPathValue("userId", "user-2")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Similarity(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualSimilarity model.SimilarityResponse
	err := json.UnmarshalRead(rr.Body, &actualSimilarity)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), *expectedSimilarity, actualSimilarity)

	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func (suite *SimilarityHandlerTestSuite) TestSimilarity_ServiceError() {
	suite.mockVoteSvc.On("GetSimilarity", mock.Anything, "user-1", "user-2").Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/vote/user-2/similarity", nil)
	req.SetPathValue("userId", "user-2")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.Similarity(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockVoteSvc.AssertExpectations(suite.T())
}

func TestSimilarityHandler(t *testing.T) {
	suite.Run(t, new(SimilarityHandlerTestSuite))
}
