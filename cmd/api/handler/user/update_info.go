package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
	"time"
)

func (h *UserHandler) UpdateInfo(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}

	userId := r.Context().Value("userId").(string)

	var req model.UpdateInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	birthdate, err := time.Parse(time.RFC3339, req.Birthdate)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format", nil)
		return
	}

	resp, err := h.svc.User().UpdateInfo(userId, req.Name, birthdate, req.Orientation)
	if err != nil {
		switch err {
		case model.ErrInvalidBirthdate:
			error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format", nil)
		case model.ErrUserTooYoung:
			error_response.Write(w, http.StatusBadRequest, "USER_TOO_YOUNG", "User must be 18 or older", nil)
		case model.ErrInvalidOrientation:
			error_response.Write(w, http.StatusBadRequest, "INVALID_ORIENTATION", "Invalid orientation", nil)
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.UpdateInfoResponse{
		Name:        resp.Name,
		Birthdate:   resp.Birthdate,
		Orientation: resp.Orientation,
	})
}
