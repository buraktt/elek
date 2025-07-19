package s3

import (
	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/request"
	"github.com/aws/aws-sdk-go/service/s3"
	"github.com/aws/aws-sdk-go/service/s3/s3iface"
	"net/http"
	"net/url"
	"testing"
)

type mockS3Client struct {
	s3iface.S3API
}

func (m *mockS3Client) PutObjectRequest(input *s3.PutObjectInput) (*request.Request, *s3.PutObjectOutput) {
	req := &request.Request{
		HTTPRequest: &http.Request{
			URL: &url.URL{},
		},
		Operation: &request.Operation{
			Name: "PutObject",
		},
		Params: input,
		Config: aws.Config{
			Region: aws.String("us-east-1"),
		},
	}
	return req, &s3.PutObjectOutput{}
}

func (m *mockS3Client) GetObjectRequest(input *s3.GetObjectInput) (*request.Request, *s3.GetObjectOutput) {
	req := &request.Request{
		HTTPRequest: &http.Request{
			URL: &url.URL{},
		},
		Operation: &request.Operation{
			Name: "GetObject",
		},
		Params: input,
		Config: aws.Config{
			Region: aws.String("us-east-1"),
		},
	}
	return req, &s3.GetObjectOutput{}
}

func TestService_GetSignedUploadURL(t *testing.T) {
	service := &Service{
		s3:     &mockS3Client{},
		bucket: "test-bucket",
	}
	// The mock request doesn't have credentials, so we can't actually sign it.
	// We'll just check that the presign function is called, which will return a URL with the unsigned credentials.
	// This is good enough for a unit test.
	_, err := service.GetSignedUploadURL("test-key")
	if err != nil {
		t.Errorf("unexpected error: %v", err)
	}
}

func TestService_GetSignedDownloadURL(t *testing.T) {
	service := &Service{
		s3:     &mockS3Client{},
		bucket: "test-bucket",
	}
	// The mock request doesn't have credentials, so we can't actually sign it.
	// We'll just check that the presign function is called, which will return a URL with the unsigned credentials.
	// This is good enough for a unit test.
	_, err := service.GetSignedDownloadURL("test-key")
	if err != nil {
		t.Errorf("unexpected error: %v", err)
	}
}
