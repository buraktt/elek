package service

import (
	"context"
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

func (m *MockImageService) CreateImage(ctx context.Context, imageId string, createdBy string, path string) (*model.Image, error) {
	args := m.Called(ctx, imageId, createdBy, path)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}

func (m *MockImageService) GetImage(ctx context.Context, id string) (*model.Image, error) {
	args := m.Called(ctx, id)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}

func (m *MockImageService) UpdateImage(ctx context.Context, userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error) {
	args := m.Called(ctx, userId, id, isUploaded, uploadedAt, thumbnailPath)
	if args.Get(0) == nil {
		return nil, args.Error(1)
	}
	return args.Get(0).(*model.Image), args.Error(1)
}
