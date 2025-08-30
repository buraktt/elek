package reactionhandler

import (
	"context"
	"elek/api/pkg/model"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type DeleteReactionHandlerTestSuite struct {
	suite.Suite
	handler         ReactionHandlerInterface
	mockService     *MockService
	mockReactionSvc *MockReactionService
}

func (suite *DeleteReactionHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockReactionSvc = new(MockReactionService)
	suite.mockService.On("Reaction").Return(suite.mockReactionSvc)
	suite.handler = New(suite.mockService)
}

func (suite *DeleteReactionHandlerTestSuite) TestDeleteReaction_Success() {
	suite.mockReactionSvc.On("DeleteReaction", mock.Anything, "user-1", "reaction-1").Return(nil)

	req := httptest.NewRequest(http.MethodPost, "/reaction/remove/reaction-1", nil)
	req.SetPathValue("reactionId", "reaction-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.DeleteReaction(rr, req)

	assert.Equal(suite.T(), http.StatusNoContent, rr.Code)
	suite.mockReactionSvc.AssertExpectations(suite.T())
}

func (suite *DeleteReactionHandlerTestSuite) TestDeleteReaction_Unauthorized() {
	req := httptest.NewRequest(http.MethodPost, "/reaction/remove/reaction-1", nil)
	rr := httptest.NewRecorder()

	suite.handler.DeleteReaction(rr, req)

	assert.Equal(suite.T(), http.StatusUnauthorized, rr.Code)
}

func (suite *DeleteReactionHandlerTestSuite) TestDeleteReaction_Forbidden() {
	suite.mockReactionSvc.On("DeleteReaction", mock.Anything, "user-1", "reaction-1").Return(errors.New("user is not the owner of the reaction"))

	req := httptest.NewRequest(http.MethodPost, "/reaction/remove/reaction-1", nil)
	req.SetPathValue("reactionId", "reaction-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.DeleteReaction(rr, req)

	assert.Equal(suite.T(), http.StatusForbidden, rr.Code)
	suite.mockReactionSvc.AssertExpectations(suite.T())
}

func (suite *DeleteReactionHandlerTestSuite) TestDeleteReaction_ServiceError() {
	suite.mockReactionSvc.On("DeleteReaction", mock.Anything, "user-1", "reaction-1").Return(errors.New("service error"))

	req := httptest.NewRequest(http.MethodPost, "/reaction/remove/reaction-1", nil)
	req.SetPathValue("reactionId", "reaction-1")
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.DeleteReaction(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockReactionSvc.AssertExpectations(suite.T())
}

func TestDeleteReactionHandler(t *testing.T) {
	suite.Run(t, new(DeleteReactionHandlerTestSuite))
}
