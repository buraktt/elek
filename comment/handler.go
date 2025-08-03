package comment

import "elek/api/pkg/model"

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"elek/api/error_response"
)

type CommentHandler struct {
	service CommentService
}

func NewHandler(service CommentService) *CommentHandler {
	return &CommentHandler{
		service: service,
	}
}

type CreateCommentRequest struct {
	Type   model.EntityType   `json:"type"`
	Parent string `json:"parent"`
	Text   string `json:"text"`
}

func (h *CommentHandler) Create(w http.ResponseWriter, r *http.Request) {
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

	comment, err := h.service.Create(r.Context(), req.Type, req.Parent, req.Text, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(comment)
}

func (h *CommentHandler) List(w http.ResponseWriter, r *http.Request) {
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/comment/"), "/")
	if len(parts) != 2 {
		error_response.Write(w, http.StatusBadRequest, "INVALID_URL", "Invalid URL")
		return
	}
	commentType := model.EntityType(parts[0])
	parent := parts[1]

	before := r.URL.Query().Get("before")
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit == 0 {
		limit = 10
	}
	userId := r.Context().Value("userId").(string)
	comments, err := h.service.List(r.Context(), userId, commentType, parent, before, limit)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(comments)
}
