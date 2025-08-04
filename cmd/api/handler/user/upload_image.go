package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"net/http"
)

func (h *UserHandler) UploadImage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	id, signedUrl, err := h.svc.User().UploadImage(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.UploadImageResponse{
		Id:        id,
		SignedUrl: signedUrl,
	})

}
