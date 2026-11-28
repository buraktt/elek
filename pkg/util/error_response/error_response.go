package error_response

import (
	"encoding/json/v2"
	"net/http"
)

type ErrorResponse struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Data    any    `json:"data,omitempty"`
}

func Write(w http.ResponseWriter, statusCode int, code string, message string, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(statusCode)
	_ = json.MarshalWrite(w, ErrorResponse{
		Code:    code,
		Message: message,
		Data:    data,
	})
}
