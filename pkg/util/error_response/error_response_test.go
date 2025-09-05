package error_response

import (
	"encoding/json"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestWrite(t *testing.T) {
	w := httptest.NewRecorder()

	Write(w, 400, "BAD_REQUEST", "Invalid input", map[string]string{"field": "email"})

	assert.Equal(t, 400, w.Code)
	assert.Equal(t, "application/json", w.Header().Get("Content-Type"))

	var response ErrorResponse
	err := json.Unmarshal(w.Body.Bytes(), &response)
	assert.NoError(t, err)
	assert.Equal(t, "BAD_REQUEST", response.Code)
	assert.Equal(t, "Invalid input", response.Message)
	expectedData := map[string]interface{}{"field": "email"}
	assert.Equal(t, expectedData, response.Data)
}

func TestErrorResponseStruct(t *testing.T) {
	errResp := ErrorResponse{
		Code:    "TEST",
		Message: "Test message",
		Data:    nil,
	}

	assert.Equal(t, "TEST", errResp.Code)
	assert.Equal(t, "Test message", errResp.Message)
	assert.Nil(t, errResp.Data)
}
