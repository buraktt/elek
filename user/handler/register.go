package user_handler

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
	"elek/api/user"
)

type RegisterRequest struct {
	Email string `json:"email"`
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if err := h.service.Register(req.Email); err != nil {
		switch err {
		case user.ErrInvalidEmail:
			error_response.Write(w, http.StatusBadRequest, "INVALID_EMAIL", "Invalid email address")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.WriteHeader(http.StatusOK)
}
