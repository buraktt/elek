package http_util

import (
	"elek/api/pkg/util/error_response"
	"net/http"
)

func CheckMethod(w http.ResponseWriter, r *http.Request, method string) bool {
	if r.Method != method {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method", nil)
		return false
	}
	return true
}
