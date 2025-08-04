package service

import (
	"io"

	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/stretchr/testify/mock"
)

type MockS3Service struct {
	mock.Mock
}

func (m *MockS3Service) setSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockS3Service) GetSignedUploadURL(key string) (string, error) {
	args := m.Called(key)
	return args.String(0), args.Error(1)
}

func (m *MockS3Service) GetSignedDownloadURL(key string) (string, error) {
	args := m.Called(key)
	return args.String(0), args.Error(1)
}

func (m *MockS3Service) DownloadFile(key string) ([]byte, error) {
	args := m.Called(key)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).([]byte), args.Error(1)
}

func (m *MockS3Service) UploadFile(key string, contentType string, body io.ReadSeeker) (*s3.PutObjectOutput, error) {
	args := m.Called(key, contentType, body)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*s3.PutObjectOutput), args.Error(1)
}
