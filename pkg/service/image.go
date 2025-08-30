package service

import (
	"context"
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"time"

	"github.com/segmentio/ksuid"
)

type ImageServiceInterface interface {
	SetSvc(svc ServiceInterface)
	CreateImage(ctx context.Context, imageId string, createdBy string, path string) (*model.Image, error)
	GetImage(ctx context.Context, id string) (*model.Image, error)
	UpdateImage(ctx context.Context, userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error)
}

type ImageService struct {
	data data.DataInterface
	svc  ServiceInterface
}

func NewImageService(data data.DataInterface) ImageServiceInterface {
	return &ImageService{
		data: data,
	}
}
func (s *ImageService) SetSvc(svc ServiceInterface) {
	s.svc = svc
}

func (s *ImageService) CreateImage(ctx context.Context, imageId string, createdBy string, path string) (*model.Image, error) {
	if imageId == "" {
		imageId = ksuid.New().String()
	}
	image := &model.Image{
		ID:        imageId,
		CreatedBy: createdBy,
		Path:      path,
	}
	return s.data.Image().Create(ctx, image)
}

func (s *ImageService) GetImage(ctx context.Context, id string) (*model.Image, error) {
	return s.data.Image().FindByID(ctx, id)
}

func (s *ImageService) UpdateImage(ctx context.Context, userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error) {
	return s.data.Image().Update(ctx, userId, id, isUploaded, &uploadedAt, thumbnailPath)
}
