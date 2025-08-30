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

type FinalizeUploadImageHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *FinalizeUploadImageHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_Success() {
	suite.mockUserSvc.On("FinalizeUploadImage", mock.Anything, "user-1", "image-1").Return("profile.jpg", true, nil)

	reqBody := model.FinalizeUploadImageRequest{ImageId: "image-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/finalize-upload-image", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res model.FinalizeUploadImageResponse
	err := json.UnmarshalRead(rr.Body, &res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "profile.jpg", res.ProfileImage)
	assert.True(suite.T(), res.IsProfileImageSafe)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_InvalidBody() {
	req := httptest.NewRequest(http.MethodPost, "/users/finalize-upload-image", bytes.NewReader([]byte("invalid json")))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusBadRequest, rr.Code)
}

func (suite *FinalizeUploadImageHandlerTestSuite) TestFinalizeUploadImage_ServiceError() {
	suite.mockUserSvc.On("FinalizeUploadImage", mock.Anything, "user-1", "image-1").Return("", false, errors.New("service error"))

	reqBody := model.FinalizeUploadImageRequest{ImageId: "image-1"}
	body, _ := json.Marshal(reqBody)
	req := httptest.NewRequest(http.MethodPost, "/users/finalize-upload-image", bytes.NewReader(body))
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.FinalizeUploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestFinalizeUploadImageHandler(t *testing.T) {
	suite.Run(t, new(FinalizeUploadImageHandlerTestSuite))
}
