package userhandler

import (
	"elek/api/pkg/service"
	"net/http"
)

type UserHandlerInterface interface {
	Register(w http.ResponseWriter, r *http.Request)
	UpdateInfo(w http.ResponseWriter, r *http.Request)
	UpdateCommunicationSettings(w http.ResponseWriter, r *http.Request)
	RemoveProfileImage(w http.ResponseWriter, r *http.Request)
	FinalizeUploadImage(w http.ResponseWriter, r *http.Request)
	UploadImage(w http.ResponseWriter, r *http.Request)
	LoginWithEmail(w http.ResponseWriter, r *http.Request)
	LoginWithGoogle(w http.ResponseWriter, r *http.Request)
	LoginWithApple(w http.ResponseWriter, r *http.Request)
	RefreshAccessToken(w http.ResponseWriter, r *http.Request)
	Me(w http.ResponseWriter, r *http.Request)
	UpdateCategories(w http.ResponseWriter, r *http.Request)
	GetUser(w http.ResponseWriter, r *http.Request)
	Similar(w http.ResponseWriter, r *http.Request)
	DeleteAccount(w http.ResponseWriter, r *http.Request)
}

type UserHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) UserHandlerInterface {
	return &UserHandler{
		svc: service,
	}
}
