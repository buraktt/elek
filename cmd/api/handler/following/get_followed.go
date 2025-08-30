package followinghandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *FollowingHandler) GetFollowed(w http.ResponseWriter, r *http.Request) {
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

	userId, ok := r.Context().Value(model.UserIDKey).(string)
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
		json.MarshalWrite(w, followed)
		return
	}

	if model.FollowingType(aType) == model.FollowingTypeQuestion {
		followed, err := h.svc.Following().GetFollowedQuestions(r.Context(), userId, before, after, 10)
		if err != nil {
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.MarshalWrite(w, followed)
		return
	}

	error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "invalid type", nil)
}
