package commenthandler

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

type ListCommentsHandlerTestSuite struct {
	suite.Suite
	handler        CommentHandlerInterface
	mockService    *MockService
	mockCommentSvc *MockCommentService
	mockCacheSvc   *MockCacheService
}

func (suite *ListCommentsHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockCommentSvc = new(MockCommentService)
	suite.mockCacheSvc = new(MockCacheService)
	suite.mockService.On("Comment").Return(suite.mockCommentSvc)
	suite.mockService.On("Cache").Return(suite.mockCacheSvc)
	suite.handler = New(suite.mockService)
}

func (suite *ListCommentsHandlerTestSuite) TestList_Success() {
	expectedComments := []*model.Comment{
		{Text: "comment 1"},
		{Text: "comment 2"},
	}
	suite.mockCommentSvc.On("List", mock.Anything, "user-1", model.QuestionType, "parent-1", "", 10).Return(expectedComments, nil)

	req := httptest.NewRequest(http.MethodGet, "/comment/question/parent-1", nil)
	req.SetPathValue("type", "question")
	req.SetPathValue("parent", "parent-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualComments []*model.Comment
	err := json.UnmarshalRead(rr.Body, &actualComments)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), expectedComments, actualComments)

	suite.mockCommentSvc.AssertExpectations(suite.T())
}

func (suite *ListCommentsHandlerTestSuite) TestList_InvalidURL() {
	suite.mockCommentSvc.On("List", mock.Anything, "user-1", model.EntityType(""), "", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/comment/invalid", nil)
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
}

func (suite *ListCommentsHandlerTestSuite) TestList_ServiceError() {
	suite.mockCommentSvc.On("List", mock.Anything, "user-1", model.QuestionType, "parent-1", "", 10).Return(nil, errors.New("service error"))

	req := httptest.NewRequest(http.MethodGet, "/comment/question/parent-1", nil)
	req.SetPathValue("type", "question")
	req.SetPathValue("parent", "parent-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.List(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockCommentSvc.AssertExpectations(suite.T())
}

func TestListCommentsHandler(t *testing.T) {
	suite.Run(t, new(ListCommentsHandlerTestSuite))
}
