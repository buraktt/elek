package comment

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"elek/api/error_response"
)

type Handler struct {
	service Service
}

func NewHandler(service Service) *Handler {
	return &Handler{
		service: service,
	}
}

type CreateCommentRequest struct {
	Type   Type   `json:"type"`
	Parent string `json:"parent"`
	Text   string `json:"text"`
	Choice string `json:"choice"`
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	userId := r.Context().Value("userId").(string)
	if userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	var req CreateCommentRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	comment, err := h.service.Create(r.Context(), req.Type, req.Parent, req.Text, userId, req.Choice)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Internal server error")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(comment)
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/comment/"), "/")
	if len(parts) != 2 {
		error_response.Write(w, http.StatusBadRequest, "INVALID_URL", "Invalid URL")
		return
	}
	commentType := Type(parts[0])
	parent := parts[1]

	before := r.URL.Query().Get("before")
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit == 0 {
		limit = 10
	}

	comments, err := h.service.List(r.Context(), commentType, parent, before, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Internal server error")
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(comments)
}
