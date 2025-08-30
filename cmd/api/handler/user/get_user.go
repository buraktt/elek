package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *UserHandler) GetUser(w http.ResponseWriter, r *http.Request) {
	currentUserId := r.Context().Value(model.UserIDKey).(string)

	userId := r.PathValue("id")
	user, err := h.svc.User().GetUser(r.Context(), userId, currentUserId)
	if err != nil {
		switch err {
		case model.ErrUserNotFound:
			error_response.Write(w, http.StatusNotFound, "USER_NOT_FOUND", "User not found", nil)
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, user)
}
