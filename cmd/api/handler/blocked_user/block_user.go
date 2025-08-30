package blockeduserhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *BlockedUserHandler) BlockUser(w http.ResponseWriter, r *http.Request) {
	userID := r.Context().Value(model.UserIDKey).(string)

	var req model.BlockUserRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	if err := h.svc.BlockedUser().BlockUser(r.Context(), userID, req.BlockedUserID); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "user may be blocked before", nil)
		return
	}

	w.WriteHeader(http.StatusOK)
}
