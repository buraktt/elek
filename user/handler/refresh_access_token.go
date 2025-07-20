package user_handler

import (
	"encoding/json"
	"log"
	"net/http"

	"elek/api/error_response"
)

type RefreshAccessTokenRequest struct {
	RefreshToken string `json:"refreshToken"`
}

type RefreshAccessTokenResponse struct {
	AccessToken string `json:"accessToken"`
}

func (h *Handler) RefreshAccessToken(w http.ResponseWriter, r *http.Request) {
	log.Println("Refreshing access token")
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req RefreshAccessTokenRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	accessToken, err := h.service.RefreshAccessToken(req.RefreshToken)
	if err != nil {
		error_response.Write(w, http.StatusUnauthorized, "INVALID_REFRESH_TOKEN", "Invalid refresh token")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(RefreshAccessTokenResponse{
		AccessToken: accessToken,
	})
}
