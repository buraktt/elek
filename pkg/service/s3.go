package service

import (
	"bytes"
	"io"
	"sync"
	"time"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/aws/aws-sdk-go/service/s3/s3iface"
)

type S3ServiceInterface interface {
	setSvc(svc ServiceInterface)
	GetSignedUploadURL(key string) (string, error)
	GetSignedDownloadURL(key string) (string, error)
	DownloadFile(key string) ([]byte, error)
	UploadFile(key string, contentType string, body io.ReadSeeker) (*s3.PutObjectOutput, error)
}

type S3Service struct {
	s3     s3iface.S3API
	bucket string
	svc    ServiceInterface
}

var s3Instance *S3Service
var s3Once = &sync.Once{}

func NewS3Service(sess *session.Session, bucket string) *S3Service {
	return &S3Service{
		s3:     s3.New(sess),
		bucket: bucket,
	}
}

func (c *S3Service) setSvc(svc ServiceInterface) {
	c.svc = svc
}

func (s *S3Service) GetSignedUploadURL(key string) (string, error) {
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

func (s *S3Service) GetSignedDownloadURL(key string) (string, error) {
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

func (s *S3Service) DownloadFile(key string) ([]byte, error) {
	result, err := s.s3.GetObject(&s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return nil, err
	}
	defer result.Body.Close()

	buf := bytes.NewBuffer(nil)
	if _, err := io.Copy(buf, result.Body); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

func (s *S3Service) UploadFile(key string, contentType string, body io.ReadSeeker) (*s3.PutObjectOutput, error) {
	return s.s3.PutObject(&s3.PutObjectInput{
		Bucket:      aws.String(s.bucket),
		Key:         aws.String(key),
		Body:        body,
		ContentType: aws.String(contentType),
	})
}
