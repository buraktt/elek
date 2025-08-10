package followinghandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *FollowingHandler) Follow(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}
	var req model.FollowRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "invalid request body", nil)

		return
	}

	userId, ok := r.Context().Value("userId").(string)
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
