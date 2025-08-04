package userhandler

import (
	"elek/api/pkg/util/error_response"
	"encoding/json"
	"net/http"
	"strconv"
)

func (h *UserHandler) Similar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)
	// userId := "30hL551B8Z4DiGjyMuSPfn2beN1"

	limitStr := r.URL.Query().Get("limit")
	limit, err := strconv.ParseUint(limitStr, 10, 64)
	if err != nil {
		limit = 10
	}

	users, err := h.svc.User().GetSimilarUsers(userId, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(users)
}
