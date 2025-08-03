package followinghandler

import (
	"elek/api/error_response"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"net/http"
)

type FollowingHandlerInterface interface {
	Follow(w http.ResponseWriter, r *http.Request)
	GetFollowed(w http.ResponseWriter, r *http.Request)
	Unfollow(w http.ResponseWriter, r *http.Request)
}

type FollowingHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) FollowingHandlerInterface {
	return &FollowingHandler{
		svc: service,
	}
}

func (h *FollowingHandler) Follow(w http.ResponseWriter, r *http.Request) {
	var req model.FollowRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "invalid request body")

		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	if err := h.svc.Following().Follow(r.Context(), userId, req.Parent, req.Type); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "FAILED_TO_FOLLOW", "failed to follow")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *FollowingHandler) GetFollowed(w http.ResponseWriter, r *http.Request) {
	aType := r.PathValue("type")
	if aType == "" {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "invalid type")
		return
	}

	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	if model.FollowingType(aType) == model.FollowingTypeUser {
		followed, err := h.svc.Following().GetFollowedUsers(r.Context(), userId, before, after, 10)
		if err != nil {
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(followed)
		return
	}

	if model.FollowingType(aType) == model.FollowingTypeQuestion {
		followed, err := h.svc.Following().GetFollowedQuestions(r.Context(), userId, before, after, 10)
		if err != nil {
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(followed)
		return
	}

	error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "invalid type")
}

func (h *FollowingHandler) Unfollow(w http.ResponseWriter, r *http.Request) {
	var req model.FollowRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "invalid request body")
		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	if err := h.svc.Following().Unfollow(r.Context(), userId, req.Parent); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "FAILED_TO_UNFOLLOW", "failed to unfollow")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
