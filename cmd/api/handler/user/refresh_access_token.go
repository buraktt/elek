package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"log"
	"net/http"
)

func (h *UserHandler) RefreshAccessToken(w http.ResponseWriter, r *http.Request) {
	log.Println("Refreshing access token")

	var req model.RefreshAccessTokenRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	accessToken, err := h.svc.User().RefreshAccessToken(r.Context(), req.RefreshToken)
	if err != nil {
		error_response.Write(w, http.StatusUnauthorized, "INVALID_REFRESH_TOKEN", "Invalid refresh token", nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, model.RefreshAccessTokenResponse{
		AccessToken: accessToken,
	})
}
