package followinghandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *FollowingHandler) GetFollowed(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodGet) {
		return
	}
	aType := r.PathValue("type")
	if aType == "" {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "invalid type", nil)
		return
	}

	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	if model.FollowingType(aType) == model.FollowingTypeUser {
		followed, err := h.svc.Following().GetFollowedUsers(r.Context(), userId, before, after, 10)
		if err != nil {
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(followed)
		return
	}

	if model.FollowingType(aType) == model.FollowingTypeQuestion {
		followed, err := h.svc.Following().GetFollowedQuestions(r.Context(), userId, before, after, 10)
		if err != nil {
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(followed)
		return
	}

	error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "invalid type", nil)
}
