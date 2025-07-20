package image

import (
	"time"

	"github.com/segmentio/ksuid"
)

type Service interface {
	CreateImage(imageId string, createdBy string, path string) (*Image, error)
	GetImage(id string) (*Image, error)
	UpdateImage(userId, id string, isUploaded bool, uploadedAt *time.Time) (*Image, error)
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{
		repository: repository,
	}
}

func (s *service) CreateImage(imageId string, createdBy string, path string) (*Image, error) {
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

func (s *service) GetImage(id string) (*Image, error) {
	return s.repository.FindByID(id)
}

func (s *service) UpdateImage(userId, id string, isUploaded bool, uploadedAt *time.Time) (*Image, error) {
	image := &Image{
		ID:         id,
		IsUploaded: isUploaded,
		UploadedAt: uploadedAt,
	}
	return s.repository.Update(userId, image)
}
