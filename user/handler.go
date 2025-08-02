package user

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"elek/api/error_response"
)

type UserHandler struct {
	service UserService
}

func NewHandler(service UserService) *UserHandler {
	return &UserHandler{service: service}
}

func (h *UserHandler) Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if _, err := h.service.Register(req.Email); err != nil {
		switch err {
		case ErrInvalidEmail:
			error_response.Write(w, http.StatusBadRequest, "INVALID_EMAIL", "Invalid email address")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *UserHandler) UpdateInfo(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	var req UpdateInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	birthdate, err := time.Parse(time.RFC3339, req.Birthdate)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format")
		return
	}

	resp, err := h.service.UpdateInfo(userId, req.Name, birthdate, req.Orientation)
	if err != nil {
		switch err {
		case ErrInvalidBirthdate:
			error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format")
		case ErrUserTooYoung:
			error_response.Write(w, http.StatusBadRequest, "USER_TOO_YOUNG", "User must be 18 or older")
		case ErrInvalidOrientation:
			error_response.Write(w, http.StatusBadRequest, "INVALID_ORIENTATION", "Invalid orientation")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(UpdateInfoResponse{
		Name:        resp.Name,
		Birthdate:   resp.Birthdate,
		Orientation: resp.Orientation,
	})
}

func (h *UserHandler) RemoveProfileImage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	err := h.service.RemoveProfileImage(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *UserHandler) FinalizeUploadImage(w http.ResponseWriter, r *http.Request) {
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

func (h *UserHandler) UploadImage(w http.ResponseWriter, r *http.Request) {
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

func (h *UserHandler) LoginWithEmail(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req LoginWithEmailRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	accessToken, refreshToken, err := h.service.LoginWithEmail(req.Email, req.Password)
	if err != nil {
		switch err {
		case ErrInvalidCredentials:
			error_response.Write(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Invalid credentials")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(LoginWithEmailResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	})
}

func (h *UserHandler) RefreshAccessToken(w http.ResponseWriter, r *http.Request) {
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

func (h *UserHandler) Me(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	user, err := h.service.GetMe(userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	var profileImage string
	if user.ProfileImage != "" {
		profileImage = os.Getenv("S3_PUBLIC_URL") + "/" + user.ProfileImage
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(MeResponse{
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

func (h *UserHandler) UpdateCategories(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	var req UpdateCategoriesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	resp, err := h.service.UpdateCategories(userId, req.Categories)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

func (h *UserHandler) GetUser(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	currentUserId := r.Context().Value("userId").(string)

	userId := r.URL.Path[len("/user/"):]

	user, err := h.service.GetUser(userId, currentUserId)
	if err != nil {
		switch err {
		case ErrUserNotFound:
			error_response.Write(w, http.StatusNotFound, "USER_NOT_FOUND", "User not found")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}

func (h *UserHandler) Similar(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)
	// userId := "30hL551B8Z4DiGjyMuSPfn2beN1"

	limitStr := r.URL.Query().Get("limit")
	limit, err := strconv.ParseUint(limitStr, 10, 64)
	if err != nil {
		limit = 10
	}

	users, err := h.service.GetSimilarUsers(userId, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(users)
}

func (h *UserHandler) Similarity(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	currentUserId := r.Context().Value("userId").(string)
	userId := r.URL.Path[len("/user/") : len(r.URL.Path)-len("/similarity")]

	user, err := h.service.GetSimilarity(userId, currentUserId)
	if err != nil {
		switch err {
		case ErrUserNotFound:
			error_response.Write(w, http.StatusNotFound, "USER_NOT_FOUND", "User not found")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}
