package userhandler

import (
	"elek/api/error_response"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strconv"
	"time"
)

type UserHandlerInterface interface {
	Register(w http.ResponseWriter, r *http.Request)
	UpdateInfo(w http.ResponseWriter, r *http.Request)
	RemoveProfileImage(w http.ResponseWriter, r *http.Request)
	FinalizeUploadImage(w http.ResponseWriter, r *http.Request)
	UploadImage(w http.ResponseWriter, r *http.Request)
	LoginWithEmail(w http.ResponseWriter, r *http.Request)
	RefreshAccessToken(w http.ResponseWriter, r *http.Request)
	Me(w http.ResponseWriter, r *http.Request)
	UpdateCategories(w http.ResponseWriter, r *http.Request)
	GetUser(w http.ResponseWriter, r *http.Request)
	Similar(w http.ResponseWriter, r *http.Request)
}

type UserHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) UserHandlerInterface {
	return &UserHandler{
		svc: service,
	}
}

func (h *UserHandler) Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req model.RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if _, err := h.svc.User().Register(req.Email); err != nil {
		switch err {
		case model.ErrInvalidEmail:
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

	var req model.UpdateInfoRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	birthdate, err := time.Parse(time.RFC3339, req.Birthdate)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format")
		return
	}

	resp, err := h.svc.User().UpdateInfo(userId, req.Name, birthdate, req.Orientation)
	if err != nil {
		switch err {
		case model.ErrInvalidBirthdate:
			error_response.Write(w, http.StatusBadRequest, "INVALID_BIRTHDATE_FORMAT", "Invalid birthdate format")
		case model.ErrUserTooYoung:
			error_response.Write(w, http.StatusBadRequest, "USER_TOO_YOUNG", "User must be 18 or older")
		case model.ErrInvalidOrientation:
			error_response.Write(w, http.StatusBadRequest, "INVALID_ORIENTATION", "Invalid orientation")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.UpdateInfoResponse{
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

	err := h.svc.User().RemoveProfileImage(userId)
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

	var req model.FinalizeUploadImageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	profileImage, isProfileImageSafe, err := h.svc.User().FinalizeUploadImage(userId, req.ImageId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.FinalizeUploadImageResponse{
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

func (h *UserHandler) LoginWithEmail(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	var req model.LoginWithEmailRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	accessToken, refreshToken, err := h.svc.User().LoginWithEmail(req.Email, req.Password)
	if err != nil {
		switch err {
		case model.ErrInvalidCredentials:
			error_response.Write(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Invalid credentials")
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		}
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(model.LoginWithEmailResponse{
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

func (h *UserHandler) UpdateCategories(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	var req model.UpdateCategoriesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	resp, err := h.svc.User().UpdateCategories(userId, req.Categories)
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
	user, err := h.svc.User().GetUser(userId, currentUserId)
	if err != nil {
		switch err {
		case model.ErrUserNotFound:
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

	users, err := h.svc.User().GetSimilarUsers(userId, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(users)
}
