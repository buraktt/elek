package userhandler

import (
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/model"
	"encoding/json"
	"net/http"
	"os"
)

func (h *UserHandler) Me(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	user, err := h.svc.User().GetMe(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	var profileImage string
	if user.ProfileImage != "" {
		profileImage = os.Getenv("S3_PUBLIC_URL") + "/" + user.ProfileImage
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.MeResponse{
		ID:                    user.ID,
		Name:                  user.Name,
		Birthdate:             user.Birthdate,
		Orientation:           user.Orientation,
		Categories:            user.Categories,
		RegistrationCompleted: user.RegistrationCompleted,
		SetupCompleted:        user.SetupCompleted,
		ProfileImage:          profileImage,
		IsProfileImageSafe:    user.IsProfileImageSafe,
	})
}
