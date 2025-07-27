package image

import (
	"time"

	"github.com/segmentio/ksuid"
)

type ImageService interface {
	CreateImage(imageId string, createdBy string, path string) (*Image, error)
	GetImage(id string) (*Image, error)
	UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*Image, error)
}

type imageService struct {
	repository ImageRepository
}

func NewService(repository ImageRepository) ImageService {
	return &imageService{
		repository: repository,
	}
}

func (s *imageService) CreateImage(imageId string, createdBy string, path string) (*Image, error) {
	if imageId == "" {
		imageId = ksuid.New().String()
	}
	image := &Image{
		ID:        imageId,
		CreatedBy: createdBy,
		Path:      path,
	}
	return s.repository.Create(image)
}

func (s *imageService) GetImage(id string) (*Image, error) {
	return s.repository.FindByID(id)
}

func (s *imageService) UpdateImage(userId, id string, isUploaded bool, uploadedAt time.Time, thumbnailPath *string) (*Image, error) {
	return s.repository.Update(userId, id, isUploaded, &uploadedAt, thumbnailPath)
}
