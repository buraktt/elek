package service

import (
	"bytes"
	datamocks "elek/api/pkg/data/mocks"
	"elek/api/pkg/model"
	"image"
	"image/color"
	"image/png"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/aws/aws-sdk-go/service/sqs"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"github.com/stretchr/testify/suite"
)

type ConsumerServiceTestSuite struct {
	suite.Suite
	consumerService *ConsumerService
	mockData        *datamocks.MockData
	mockVoteRepo    *datamocks.MockVoteRepository
	mockImageSvc    *MockImageService
	mockS3Svc       *MockS3Service
	mockQdrantSvc   *MockQdrantService
	mockService     *MockService
}

func (suite *ConsumerServiceTestSuite) SetupTest() {
	suite.mockData = new(datamocks.MockData)
	suite.mockVoteRepo = new(datamocks.MockVoteRepository)
	suite.mockImageSvc = new(MockImageService)
	suite.mockS3Svc = new(MockS3Service)
	suite.mockQdrantSvc = new(MockQdrantService)
	suite.mockService = new(MockService)

	suite.mockData.On("Vote").Return(suite.mockVoteRepo)

	suite.consumerService = &ConsumerService{
		data:     suite.mockData,
		sqsSvc:   &sqs.SQS{},
		queueURL: "test-queue",
	}

	suite.mockService.On("Image").Return(suite.mockImageSvc)
	suite.mockService.On("S3").Return(suite.mockS3Svc)
	suite.mockService.On("Qdrant").Return(suite.mockQdrantSvc)

	suite.consumerService.setSvc(suite.mockService)
	suite.consumerService.taskHandlers = map[string]func(message map[string]interface{}) error{
		"createThumbnail":  suite.consumerService.createThumbnail,
		"resetVoteVectors": suite.consumerService.resetVoteVectors,
		"syncVoteVectors":  suite.consumerService.syncVoteVectors,
	}
}

func (suite *ConsumerServiceTestSuite) TestCreateThumbnail_Success() {
	// Create a dummy image
	img := image.NewRGBA(image.Rect(0, 0, 10, 10))
	for x := 0; x < 10; x++ {
		for y := 0; y < 10; y++ {
			img.Set(x, y, color.White)
		}
	}
	var buf bytes.Buffer
	png.Encode(&buf, img)

	uploadedAt := time.Now()
	suite.mockImageSvc.On("GetImage", "img-1").Return(&model.Image{ID: "img-1", Path: "path/to/img.png", UploadedAt: &uploadedAt}, nil)
	suite.mockS3Svc.On("DownloadFile", "path/to/img.png").Return(buf.Bytes(), nil)
	suite.mockS3Svc.On("UploadFile", mock.Anything, "image/jpeg", mock.Anything).Return(&s3.PutObjectOutput{}, nil)
	suite.mockImageSvc.On("UpdateImage", mock.Anything, "img-1", true, mock.Anything, mock.AnythingOfType("*string")).Return(&model.Image{}, nil)

	message := map[string]interface{}{
		"payload": map[string]interface{}{
			"imageId": "img-1",
		},
	}
	err := suite.consumerService.createThumbnail(message)

	assert.NoError(suite.T(), err)
	suite.mockImageSvc.AssertExpectations(suite.T())
	suite.mockS3Svc.AssertExpectations(suite.T())
}

func TestConsumerService(t *testing.T) {
	suite.Run(t, new(ConsumerServiceTestSuite))
}
