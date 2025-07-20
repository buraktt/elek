package user_handler

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
)

type FinalizeUploadImageRequest struct {
	ImageId string `json:"imageId"`
}

type FinalizeUploadImageResponse struct {
	ProfileImage       string `json:"profileImage"`
	IsProfileImageSafe bool   `json:"isProfileImageSafe"`
}

func (h *Handler) FinalizeUploadImage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	var req FinalizeUploadImageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	profileImage, isProfileImageSafe, err := h.service.FinalizeUploadImage(userId, req.ImageId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(FinalizeUploadImageResponse{
		ProfileImage:       profileImage,
		IsProfileImageSafe: isProfileImageSafe,
	})
}
