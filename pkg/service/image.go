package service

import (
	"elek/api/pkg/data"
	"elek/api/pkg/model"
	"time"

	"github.com/segmentio/ksuid"
)

type ImageServiceInterface interface {
	SetSvc(svc ServiceInterface)
	CreateImage(imageId string, createdBy string, path string) (*model.Image, error)
	GetImage(id string) (*model.Image, error)
	UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error)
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

func (s *ImageService) CreateImage(imageId string, createdBy string, path string) (*model.Image, error) {
	if imageId == "" {
		imageId = ksuid.New().String()
	}
	image := &model.Image{
		ID:        imageId,
		CreatedBy: createdBy,
		Path:      path,
	}
	return s.data.Image().Create(image)
}

func (s *ImageService) GetImage(id string) (*model.Image, error) {
	return s.data.Image().FindByID(id)
}

func (s *ImageService) UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error) {
	return s.data.Image().Update(userId, id, isUploaded, &uploadedAt, thumbnailPath)
}
