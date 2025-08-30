package service

import (
	"bytes"
	"context"
	"errors"
	"strings"
	"testing"

	"io"

	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type S3ServiceTestSuite struct {
	suite.Suite
	s3Service *S3Service
	mockS3    *MockS3Client
}

func (suite *S3ServiceTestSuite) SetupTest() {
	suite.mockS3 = new(MockS3Client)
	suite.s3Service = &S3Service{
		s3:     suite.mockS3,
		bucket: "test-bucket",
	}
}

func (suite *S3ServiceTestSuite) TestDownloadFile_Success() {
	output := &s3.GetObjectOutput{
		Body: io.NopCloser(strings.NewReader("test file content")),
	}
	suite.mockS3.On("GetObjectWithContext", mock.Anything, mock.Anything, mock.Anything).Return(output, nil)

	data, err := suite.s3Service.DownloadFile(context.Background(), "test-key")

	assert.NoError(suite.T(), err)
	assert.Equal(suite.T(), []byte("test file content"), data)
	suite.mockS3.AssertExpectations(suite.T())
}

func (suite *S3ServiceTestSuite) TestUploadFile_Success() {
	output := &s3.PutObjectOutput{}
	suite.mockS3.On("PutObjectWithContext", mock.Anything, mock.Anything, mock.Anything).Return(output, nil)

	_, err := suite.s3Service.UploadFile(context.Background(), "test-key", "text/plain", bytes.NewReader([]byte("test")))

	assert.NoError(suite.T(), err)
	suite.mockS3.AssertExpectations(suite.T())
}

func (suite *S3ServiceTestSuite) TestDownloadFile_Error() {
	suite.mockS3.On("GetObjectWithContext", mock.Anything, mock.Anything, mock.Anything).Return(nil, errors.New("s3 error"))

	_, err := suite.s3Service.DownloadFile(context.Background(), "test-key")

	assert.Error(suite.T(), err)
	assert.Equal(suite.T(), "s3 error", err.Error())
	suite.mockS3.AssertExpectations(suite.T())
}

func TestS3Service(t *testing.T) {
	suite.Run(t, new(S3ServiceTestSuite))
}
