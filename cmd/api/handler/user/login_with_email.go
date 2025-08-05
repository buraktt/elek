package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"net/http"
)

func (h *UserHandler) LoginWithEmail(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req model.LoginWithEmailRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	accessToken, refreshToken, err := h.svc.User().LoginWithEmail(req.Email, req.Password, r.Header.Get("User-Agent"))
	if err != nil {
		switch err {
		case model.ErrInvalidCredentials:
			error_response.Write(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Invalid credentials")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.LoginWithEmailResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	})
}
