package blockeduserhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"net/http"
)

func (h *BlockedUserHandler) BlockUser(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userID := r.Context().Value("userId").(string)

	var req model.BlockUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if err := h.svc.BlockedUser().BlockUser(userID, req.BlockedUserID); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "user may be blocked before")
		return
	}

	w.WriteHeader(http.StatusOK)
}
