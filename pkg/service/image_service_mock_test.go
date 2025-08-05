package service

import (
	"elek/api/pkg/model"
	"time"

	"github.com/stretchr/testify/mock"
)

type MockImageService struct {
	mock.Mock
}

func (m *MockImageService) SetSvc(svc ServiceInterface) {
	m.Called(svc)
}

func (m *MockImageService) CreateImage(imageId string, createdBy string, path string) (*model.Image, error) {
	args := m.Called(imageId, createdBy, path)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}

func (m *MockImageService) GetImage(id string) (*model.Image, error) {
	args := m.Called(id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}

func (m *MockImageService) UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error) {
	args := m.Called(userId, id, isUploaded, uploadedAt, thumbnailPath)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}
