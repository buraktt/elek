package userhandler

import (
	"bytes"
	"context"
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type UpdateInfoHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *UpdateInfoHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_Success() {
	birthdate := time.Now().AddDate(-20, 0, 0)
	expectedResponse := model.MeResponse{ID: "user-1", Name: "New Name", Birthdate: &birthdate, Orientation: "straight"}
	suite.mockUserSvc.On("UpdateInfo", "user-1", "New Name", mock.AnythingOfType("time.Time"), model.Orientation("straight")).Return(expectedResponse, nil)

	reqBody := model.UpdateInfoRequest{Name: "New Name", Birthdate: birthdate.Format(time.RFC3339), Orientation: "straight"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/info", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var actualResponse model.UpdateInfoResponse
	err := json.NewDecoder(rr.Body).Decode(&actualResponse)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "New Name", actualResponse.Name)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/info", nil)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/info", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_InvalidBirthdate() {
	reqBody := model.UpdateInfoRequest{Name: "New Name", Birthdate: "invalid-date", Orientation: "straight"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/info", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_UserTooYoung() {
	birthdate := time.Now().AddDate(-17, 0, 0)
	suite.mockUserSvc.On("UpdateInfo", "user-1", "New Name", mock.AnythingOfType("time.Time"), model.Orientation("straight")).Return(model.MeResponse{}, model.ErrUserTooYoung)

	reqBody := model.UpdateInfoRequest{Name: "New Name", Birthdate: birthdate.Format(time.RFC3339), Orientation: "straight"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/info", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_InvalidOrientation() {
	birthdate := time.Now().AddDate(-20, 0, 0)
	suite.mockUserSvc.On("UpdateInfo", "user-1", "New Name", mock.AnythingOfType("time.Time"), model.Orientation("invalid")).Return(model.MeResponse{}, model.ErrInvalidOrientation)

	reqBody := model.UpdateInfoRequest{Name: "New Name", Birthdate: birthdate.Format(time.RFC3339), Orientation: "invalid"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/info", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UpdateInfoHandlerTestSuite) TestUpdateInfo_ServiceError() {
	birthdate := time.Now().AddDate(-20, 0, 0)
	suite.mockUserSvc.On("UpdateInfo", "user-1", "New Name", mock.AnythingOfType("time.Time"), model.Orientation("straight")).Return(model.MeResponse{}, errors.New("service error"))

	reqBody := model.UpdateInfoRequest{Name: "New Name", Birthdate: birthdate.Format(time.RFC3339), Orientation: "straight"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/info", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UpdateInfo(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestUpdateInfoHandler(t *testing.T) {
	suite.Run(t, new(UpdateInfoHandlerTestSuite))
}
