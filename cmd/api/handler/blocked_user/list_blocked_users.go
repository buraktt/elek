package blockeduserhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *BlockedUserHandler) ListBlockedUsers(w http.ResponseWriter, r *http.Request) {
	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}

	userID := r.Context().Value(model.UserIDKey).(string)

	blockedUsers, err := h.svc.BlockedUser().GetBlockedUsers(r.Context(), userID, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, blockedUsers)
}
