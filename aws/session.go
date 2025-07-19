package aws

import (
	"github.com/aws/aws-sdk-go/aws"
	"github.com/aws/aws-sdk-go/aws/credentials"
	"github.com/aws/aws-sdk-go/aws/session"
)

func NewSession(endpoint string, accessKeyId string, secretAccessKey string, region string) (*session.Session, error) {
	creds := credentials.NewStaticCredentials(accessKeyId, secretAccessKey, "")

	awsConfig := &aws.Config{
		Region:      aws.String(region),
		Credentials: creds,
	}

	if endpoint != "" {
		awsConfig.Endpoint = aws.String(endpoint)
		awsConfig.S3ForcePathStyle = aws.Bool(true)
	}

	sess, err := session.NewSession(awsConfig)
	if err != nil {
		return nil, err
	}
	return sess, nil
}
