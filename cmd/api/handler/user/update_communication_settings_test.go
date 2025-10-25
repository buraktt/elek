package userhandler

import (
	"bytes"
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

type UpdateCommunicationSettingsHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *UpdateCommunicationSettingsHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *UpdateCommunicationSettingsHandlerTestSuite) TestUpdateCommunicationSettings_Success() {
	expectedResponse := model.MeResponse{ID: "user-1", ChatThreshold: 50, NotifyOnPublish: true, NotifyOnFollow: false, NotifyOnReply: true}
	suite.mockUserSvc.On("UpdateCommunicationSettings", mock.Anything, "user-1", 50, true, false, true, false).Return(expectedResponse, nil)

	reqBody := model.UpdateCommunicationSettingsRequest{ChatThreshold: 50, NotifyOnPublish: true, NotifyOnFollow: false, NotifyOnReply: true}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/user/updateCommunicationSettings", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCommunicationSettings(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualResponse model.MeResponse
	err := json.UnmarshalRead(rr.Body, &actualResponse)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), 50, actualResponse.ChatThreshold)
	assert.Equal(suite.T(), true, actualResponse.NotifyOnPublish)
	assert.Equal(suite.T(), false, actualResponse.NotifyOnFollow)
	assert.Equal(suite.T(), true, actualResponse.NotifyOnReply)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UpdateCommunicationSettingsHandlerTestSuite) TestUpdateCommunicationSettings_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/user/updateCommunicationSettings", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCommunicationSettings(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *UpdateCommunicationSettingsHandlerTestSuite) TestUpdateCommunicationSettings_InvalidChatThreshold() {
	suite.mockUserSvc.On("UpdateCommunicationSettings", mock.Anything, "user-1", 150, true, false, true, false).Return(model.MeResponse{}, model.ErrInvalidChatThreshold)

	reqBody := model.UpdateCommunicationSettingsRequest{ChatThreshold: 150, NotifyOnPublish: true, NotifyOnFollow: false, NotifyOnReply: true}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/user/updateCommunicationSettings", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCommunicationSettings(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UpdateCommunicationSettingsHandlerTestSuite) TestUpdateCommunicationSettings_ServiceError() {
	suite.mockUserSvc.On("UpdateCommunicationSettings", mock.Anything, "user-1", 50, true, false, true, false).Return(model.MeResponse{}, errors.New("service error"))

	reqBody := model.UpdateCommunicationSettingsRequest{ChatThreshold: 50, NotifyOnPublish: true, NotifyOnFollow: false, NotifyOnReply: true}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/user/updateCommunicationSettings", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateCommunicationSettings(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestUpdateCommunicationSettingsHandler(t *testing.T) {
	suite.Run(t, new(UpdateCommunicationSettingsHandlerTestSuite))
}
