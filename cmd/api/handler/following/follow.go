package followinghandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *FollowingHandler) Follow(w http.ResponseWriter, r *http.Request) {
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

	if err := h.svc.Following().Follow(r.Context(), userId, req.Parent, req.Type); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "FAILED_TO_FOLLOW", "failed to follow", nil)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
