package user_handler

import (
	"encoding/json"
	"net/http"
	"os"

	"elek/api/error_response"
	"elek/api/user"
)


func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	userResponse, err := h.service.GetMe(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	var meCategories []user.MeUserCategory
	for _, c := range userResponse.Categories {
		meCategories = append(meCategories, user.MeUserCategory{
			UserCategoryBase: user.UserCategoryBase{
				ID:       c.ID,
				IsActive: c.IsActive,
			},
		})
	}

	var profileImage string
	if userResponse.ProfileImage != "" {
		profileImage = os.Getenv("S3_PUBLIC_URL") + "/" + userResponse.ProfileImage
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user.MeResponse{
		ID:                    userResponse.ID,
		Name:                  userResponse.Name,
		Birthdate:             userResponse.Birthdate,
		Orientation:           userResponse.Orientation,
		Categories:            meCategories,
		RegistrationCompleted: userResponse.RegistrationCompleted,
		SetupCompleted:        userResponse.SetupCompleted,
		ProfileImage:          profileImage,
		IsProfileImageSafe:    userResponse.IsProfileImageSafe,
	})
}
