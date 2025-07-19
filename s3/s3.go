package s3

import (
	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/aws/aws-sdk-go/service/s3/s3iface"
	"time"
)

type Service struct {
	s3     s3iface.S3API
	bucket string
}

func NewService(sess *session.Session, bucket string) *Service {
	return &Service{
		s3:     s3.New(sess),
		bucket: bucket,
	}
}

func (s *Service) GetSignedUploadURL(key string) (string, error) {
	req, _ := s.s3.PutObjectRequest(&s3.PutObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	url, err := req.Presign(15 * time.Minute)
	if err != nil {
		return "", err
	}
	return url, nil
}

func (s *Service) GetSignedDownloadURL(key string) (string, error) {
	req, _ := s.s3.GetObjectRequest(&s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	url, err := req.Presign(15 * time.Minute)
	if err != nil {
		return "", err
	}
	return url, nil
}
