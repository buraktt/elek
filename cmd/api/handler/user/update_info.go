package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
	"time"
)

func (h *UserHandler) UpdateInfo(w http.ResponseWriter, r *http.Request) {

	userId := r.Context().Value(model.UserIDKey).(string)

	var req model.UpdateInfoRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	birthdate, err := time.Parse(time.RFC3339, req.Birthdate)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format", nil)
		return
	}

	resp, err := h.svc.User().UpdateInfo(r.Context(), userId, req.Name, birthdate)
	if err != nil {
		switch err {
		case model.ErrInvalidBirthdate:
			error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format", nil)
		case model.ErrUserTooYoung:
			error_response.Write(w, http.StatusBadRequest, "USER_TOO_YOUNG", "User must be 18 or older", nil)
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, resp)
}
