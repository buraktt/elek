package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
	"os"
)

func (h *UserHandler) Me(w http.ResponseWriter, r *http.Request) {

	userId := r.Context().Value(model.UserIDKey).(string)

	user, err := h.svc.User().GetMe(r.Context(), userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	var profileImage string
	if user.ProfileImage != "" {
		profileImage = os.Getenv("S3_PUBLIC_URL") + "/" + user.ProfileImage
	}

	state := ""
	if user.State != nil {
		state = string(*user.State)
	}

	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, model.MeResponse{
		ID:                    user.ID,
		Name:                  user.Name,
		Birthdate:             user.Birthdate,
		Categories:            user.Categories,
		RegistrationCompleted: user.RegistrationCompleted,
		SetupCompleted:        user.SetupCompleted,
		ProfileImage:          profileImage,
		IsProfileImageSafe:    user.IsProfileImageSafe,
		ChatThreshold:         user.ChatThreshold,
		NotifyOnPublish:       user.NotifyOnPublish,
		NotifyOnFollow:        user.NotifyOnFollow,
		NotifyOnReply:         user.NotifyOnReply,
		State:                 state,
	})
}
