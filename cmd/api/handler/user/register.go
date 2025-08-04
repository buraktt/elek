package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"net/http"
)

func (h *UserHandler) Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req model.RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if _, err := h.svc.User().Register(req.Email); err != nil {
		switch err {
		case model.ErrInvalidEmail:
			error_response.Write(w, http.StatusBadRequest, "INVALID_EMAIL", "Invalid email address")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.WriteHeader(http.StatusOK)
}
