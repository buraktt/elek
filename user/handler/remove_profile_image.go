package user_handler

import (
	"net/http"

	"elek/api/error_response"
)

func (h *Handler) RemoveProfileImage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	err := h.service.RemoveProfileImage(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.WriteHeader(http.StatusOK)
}
