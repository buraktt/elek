package blocked_user

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
)

type BlockedUserHandler struct {
	service BlockedUserService
}

func NewHandler(service BlockedUserService) *BlockedUserHandler {
	return &BlockedUserHandler{
		service: service,
	}
}

func (h *BlockedUserHandler) BlockUser(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userID := r.Context().Value("userId").(string)

	var req BlockUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if err := h.service.BlockUser(userID, req.BlockedUserID); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "user may be blocked before")
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *BlockedUserHandler) RemoveBlock(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userID := r.Context().Value("userId").(string)

	var req BlockUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if err := h.service.RemoveBlock(userID, req.BlockedUserID); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.WriteHeader(http.StatusOK)
}
