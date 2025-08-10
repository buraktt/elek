package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

func (h *UserHandler) LoginWithEmail(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}

	var req model.LoginWithEmailRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	accessToken, refreshToken, err := h.svc.User().LoginWithEmail(req.Email, req.Password, r.Header.Get("User-Agent"))
	if err != nil {
		switch err {
		case model.ErrInvalidCredentials:
			error_response.Write(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Invalid credentials", nil)
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.LoginWithEmailResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	})
}
