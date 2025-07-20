package user_handler

import (
	"encoding/json"
	"net/http"
	"time"

	"elek/api/error_response"
	"elek/api/user"
)

type UpdateInfoRequest struct {
	Name        string           `json:"name"`
	Birthdate   string           `json:"birthdate"`
	Orientation user.Orientation `json:"orientation"`
}

type UpdateInfoResponse struct {
	Name        string           `json:"name"`
	Birthdate   *time.Time       `json:"birthdate,omitempty"`
	Orientation user.Orientation `json:"orientation,omitempty"`
}

func (h *Handler) UpdateInfo(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	var req UpdateInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	birthdate, err := time.Parse(time.RFC3339, req.Birthdate)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format")
		return
	}

	resp, err := h.service.UpdateInfo(userId, req.Name, birthdate, req.Orientation)
	if err != nil {
		switch err {
		case user.ErrInvalidBirthdate:
			error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format")
		case user.ErrUserTooYoung:
			error_response.Write(w, http.StatusBadRequest, "USER_TOO_YOUNG", "User must be 18 or older")
		case user.ErrInvalidOrientation:
			error_response.Write(w, http.StatusBadRequest, "INVALID_ORIENTATION", "Invalid orientation")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(UpdateInfoResponse{
		Name:        resp.Name,
		Birthdate:   resp.Birthdate,
		Orientation: resp.Orientation,
	})
}
