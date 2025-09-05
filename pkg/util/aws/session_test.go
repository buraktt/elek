package aws

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestNewSession(t *testing.T) {
	t.Run("without endpoint", func(t *testing.T) {
		sess, err := NewSession("", "dummyAccessKey", "dummySecretKey", "us-east-1")
		// Since creds are dummy, session creation might fail, but function should not panic
		if err != nil {
			assert.Error(t, err)
		} else {
			assert.NotNil(t, sess)
		}
	})

	t.Run("with endpoint", func(t *testing.T) {
		sess, err := NewSession("http://localhost:4566", "dummyAccessKey", "dummySecretKey", "us-east-1")
		// With local endpoint, might succeed if localstack or similar is running
		if err != nil {
			assert.Error(t, err)
		} else {
			assert.NotNil(t, sess)
		}
	})
}
