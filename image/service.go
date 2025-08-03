package image

import "elek/api/pkg/model"

import (
	"time"

	"github.com/segmentio/ksuid"
)

type ImageService interface {
	CreateImage(imageId string, createdBy string, path string) (*model.Image, error)
	GetImage(id string) (*model.Image, error)
	UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error)
}

type imageService struct {
	repository ImageRepository
}

func NewService(repository ImageRepository) ImageService {
	return &imageService{
		repository: repository,
	}
}

func (s *imageService) CreateImage(imageId string, createdBy string, path string) (*model.Image, error) {
	if imageId == "" {
		imageId = ksuid.New().String()
	}
	image := &model.Image{
		ID:        imageId,
		CreatedBy: createdBy,
		Path:      path,
	}
	return s.repository.Create(image)
}

func (s *imageService) GetImage(id string) (*model.Image, error) {
	return s.repository.FindByID(id)
}

func (s *imageService) UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*model.Image, error) {
	return s.repository.Update(userId, id, isUploaded, &uploadedAt, thumbnailPath)
}
