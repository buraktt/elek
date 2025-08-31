package service

import (
	"bytes"
	"context"
	"io"
	"time"

	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/session"
	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/aws/aws-sdk-go/service/s3/s3iface"
)

type S3ServiceInterface interface {
	SetSvc(svc ServiceInterface)
	GetSignedUploadURL(ctx context.Context, key string) (string, error)
	GetSignedDownloadURL(ctx context.Context, key string) (string, error)
	DownloadFile(ctx context.Context, key string) ([]byte, error)
	UploadFile(ctx context.Context, key string, contentType string, body io.ReadSeeker) (*s3.PutObjectOutput, error)
}

type S3Service struct {
	s3     s3iface.S3API
	bucket string
	svc    ServiceInterface
}

func NewS3Service(sess *session.Session, bucket string) *S3Service {
	return &S3Service{
		s3:     s3.New(sess),
		bucket: bucket,
	}
}

func (c *S3Service) SetSvc(svc ServiceInterface) {
	c.svc = svc
}

func (s *S3Service) GetSignedUploadURL(ctx context.Context, key string) (string, error) {
	req, _ := s.s3.PutObjectRequest(&s3.PutObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	req.SetContext(ctx)
	url, err := req.Presign(15 * time.Minute)
	if err != nil {
		return "", err
	}
	return url, nil
}

func (s *S3Service) GetSignedDownloadURL(ctx context.Context, key string) (string, error) {
	req, _ := s.s3.GetObjectRequest(&s3.GetObjectInput{
		Bucket: aws.String(s.bucket),
		Key:    aws.String(key),
	})
	req.SetContext(ctx)
	url, err := req.Presign(15 * time.Minute)
	if err != nil {
		return "", err
	}
	return url, nil
}

func (s *S3Service) DownloadFile(ctx context.Context, key string) ([]byte, error) {
	result, err := s.s3.GetObjectWithContext(ctx, &s3.GetObjectInput{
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

func (s *S3Service) UploadFile(ctx context.Context, key string, contentType string, body io.ReadSeeker) (*s3.PutObjectOutput, error) {
	return s.s3.PutObjectWithContext(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(s.bucket),
		Key:         aws.String(key),
		Body:        body,
		ContentType: aws.String(contentType),
	})
}
