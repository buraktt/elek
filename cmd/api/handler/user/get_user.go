package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"net/http"
)

func (h *UserHandler) GetUser(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	currentUserId := r.Context().Value("userId").(string)

	userId := r.URL.Path[len("/user/"):]
	user, err := h.svc.User().GetUser(userId, currentUserId)
	if err != nil {
		switch err {
		case model.ErrUserNotFound:
			error_response.Write(w, http.StatusNotFound, "USER_NOT_FOUND", "User not found")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}
