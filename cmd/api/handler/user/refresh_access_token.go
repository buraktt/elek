package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"log"
	"net/http"
)

func (h *UserHandler) RefreshAccessToken(w http.ResponseWriter, r *http.Request) {
	log.Println("Refreshing access token")
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req model.RefreshAccessTokenRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	accessToken, err := h.svc.User().RefreshAccessToken(req.RefreshToken)
	if err != nil {
		error_response.Write(w, http.StatusUnauthorized, "INVALID_REFRESH_TOKEN", "Invalid refresh token")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.RefreshAccessTokenResponse{
		AccessToken: accessToken,
	})
}
