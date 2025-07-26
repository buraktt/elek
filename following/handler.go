package following

import (
	"elek/api/auth"
	"elek/api/error_response"
	"elek/api/identity"
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

type FollowingHandler struct {
	service FollowingService
}

func NewFollowingHandler(service FollowingService) *FollowingHandler {
	return &FollowingHandler{
		service: service,
	}
}

func (h *FollowingHandler) RegisterRoutes(r chi.Router) {
	r.Post("/following/follow", h.Follow)
	r.Post("/following/unfollow", h.Unfollow)
}

type followRequest struct {
	Type   FollowingType `json:"type"`
	Parent string        `json:"parent"`
}

func (h *FollowingHandler) Follow(w http.ResponseWriter, r *http.Request) {
	var req followRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.New(w, http.StatusBadRequest, "invalid request body")
		return
	}

	user := r.Context().Value(auth.UserContextKey).(*identity.User)
	parent, err := primitive.ObjectIDFromHex(req.Parent)
	if err != nil {
		error_response.New(w, http.StatusBadRequest, "invalid parent id")
		return
	}

	if err := h.service.Follow(r.Context(), user.ID, parent, req.Type); err != nil {
		error_response.New(w, http.StatusInternalServerError, "failed to follow")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *FollowingHandler) Unfollow(w http.ResponseWriter, r *http.Request) {
	var req followRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.New(w, http.StatusBadRequest, "invalid request body")
		return
	}

	user := r.Context().Value(auth.UserContextKey).(*identity.User)
	parent, err := primitive.ObjectIDFromHex(req.Parent)
	if err != nil {
		error_response.New(w, http.StatusBadRequest, "invalid parent id")
		return
	}

	if err := h.service.Unfollow(r.Context(), user.ID, parent); err != nil {
		error_response.New(w, http.StatusInternalServerError, "failed to unfollow")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
