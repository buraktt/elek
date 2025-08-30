package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *UserHandler) FinalizeUploadImage(w http.ResponseWriter, r *http.Request) {

	userId := r.Context().Value(model.UserIDKey).(string)

	var req model.FinalizeUploadImageRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	profileImage, isProfileImageSafe, err := h.svc.User().FinalizeUploadImage(r.Context(), userId, req.ImageId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, model.FinalizeUploadImageResponse{
		ProfileImage:       profileImage,
		IsProfileImageSafe: isProfileImageSafe,
	})
}
