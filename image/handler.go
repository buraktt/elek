package image

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"

	"github.com/go-chi/chi/v5"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{service: service}
}

func (h *Handler) GetImage(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	image, err := h.service.GetImage(id)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}
	if image == nil {
		error_response.Write(w, http.StatusNotFound, "NOT_FOUND", "Image not found")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(image)
}

type CreateImageRequest struct {
	Path string `json:"path"`
}

func (h *Handler) CreateImage(w http.ResponseWriter, r *http.Request) {
	userId := r.Context().Value("userId").(string)
	var req CreateImageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}
	image, err := h.service.CreateImage(userId, req.Path)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(image)
}
