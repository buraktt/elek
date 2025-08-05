package userhandler

import (
	"context"
	"elek/api/pkg/model"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
)

type UploadImageHandlerTestSuite struct {
	suite.Suite
	handler     UserHandlerInterface
	mockService *MockService
	mockUserSvc *MockUserService
}

func (suite *UploadImageHandlerTestSuite) SetupTest() {
	suite.mockService = new(MockService)
	suite.mockUserSvc = new(MockUserService)
	suite.mockService.On("User").Return(suite.mockUserSvc)
	suite.handler = New(suite.mockService)
}

func (suite *UploadImageHandlerTestSuite) TestUploadImage_Success() {
	suite.mockUserSvc.On("UploadImage", "user-1").Return("image-1", "signed-url", nil)

	req := httptest.NewRequest(http.MethodPost, "/users/upload-image", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusOK, rr.Code)

	var res model.UploadImageResponse
	err := json.NewDecoder(rr.Body).Decode(&res)
	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), "image-1", res.Id)
	assert.Equal(suite.T(), "signed-url", res.SignedUrl)

	suite.mockUserSvc.AssertExpectations(suite.T())
}

func (suite *UploadImageHandlerTestSuite) TestUploadImage_InvalidMethod() {
	req := httptest.NewRequest(http.MethodGet, "/users/upload-image", nil)
	rr := httptest.NewRecorder()

	suite.handler.UploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusMethodNotAllowed, rr.Code)
}

func (suite *UploadImageHandlerTestSuite) TestUploadImage_ServiceError() {
	suite.mockUserSvc.On("UploadImage", "user-1").Return("", "", errors.New("service error"))

	req := httptest.NewRequest(http.MethodPost, "/users/upload-image", nil)
	ctx := context.WithValue(req.Context(), "userId", "user-1")
	req = req.WithContext(ctx)
	rr := httptest.NewRecorder()

	suite.handler.UploadImage(rr, req)

	assert.Equal(suite.T(), http.StatusInternalServerError, rr.Code)
	suite.mockUserSvc.AssertExpectations(suite.T())
}

func TestUploadImageHandler(t *testing.T) {
	suite.Run(t, new(UploadImageHandlerTestSuite))
}
