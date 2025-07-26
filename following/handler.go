package following

import (
	"elek/api/error_response"
	"encoding/json"
	"net/http"
)

type FollowingHandler struct {
	service FollowingService
}

func NewHandler(service FollowingService) *FollowingHandler {
	return &FollowingHandler{
		service: service,
	}
}

func (h *FollowingHandler) Follow(w http.ResponseWriter, r *http.Request) {
	var req FollowRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "invalid request body")

		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	if err := h.service.Follow(r.Context(), userId, req.Parent, req.Type); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "FAILED_TO_FOLLOW", "failed to follow")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *FollowingHandler) Unfollow(w http.ResponseWriter, r *http.Request) {
	var req FollowRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "invalid request body")
		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	if err := h.service.Unfollow(r.Context(), userId, req.Parent); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "FAILED_TO_UNFOLLOW", "failed to unfollow")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
