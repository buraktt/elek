package followinghandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *FollowingHandler) Unfollow(w http.ResponseWriter, r *http.Request) {
	var req model.FollowRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "invalid request body", nil)
		return
	}

	userId, ok := r.Context().Value(model.UserIDKey).(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	if err := h.svc.Following().Unfollow(r.Context(), userId, req.Parent); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "FAILED_TO_UNFOLLOW", "failed to unfollow", nil)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
