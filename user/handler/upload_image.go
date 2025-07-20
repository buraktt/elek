package user_handler

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
)

type UploadImageResponse struct {
	Id        string `json:"id"`
	SignedUrl string `json:"signedUrl"`
}

func (h *Handler) UploadImage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	id, signedUrl, err := h.service.UploadImage(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(UploadImageResponse{
		Id:        id,
		SignedUrl: signedUrl,
	})

}
