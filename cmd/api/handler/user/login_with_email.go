package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *UserHandler) LoginWithEmail(w http.ResponseWriter, r *http.Request) {

	var req model.LoginWithEmailRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	accessToken, refreshToken, err := h.svc.User().LoginWithEmail(r.Context(), req.Email, req.Password, r.Header.Get("User-Agent"))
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
	json.MarshalWrite(w, model.LoginWithEmailResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	})
}
