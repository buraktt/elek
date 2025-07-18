package reaction

import (
	"encoding/json"
	"net/http"
	"strings"

	"elek/api/comment"
	"elek/api/error_response"
	"elek/api/question"
	"elek/api/user"
)

type Handler struct {
	service Service
}

func NewHandler(service Service, userService user.Service, questionService question.Service, commentService comment.Service) *Handler {
	return &Handler{
		service: service,
	}
}

type CreateReactionRequest struct {
	Type     string `json:"type"`
	Parent   string `json:"parent"`
	Reaction string `json:"reaction"`
}

func (h *Handler) CreateReaction(w http.ResponseWriter, r *http.Request) {
	userId := r.Context().Value("userId").(string)
	if userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	var req CreateReactionRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST", "Invalid request body")
		return
	}

	reactionResponse, err := h.service.CreateReaction(r.Context(), userId, Type(req.Type), req.Parent, ReactionEnum(req.Reaction))
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(reactionResponse)
}

func (h *Handler) DeleteReaction(w http.ResponseWriter, r *http.Request) {
	userId := r.Context().Value("userId").(string)
	if userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	id := strings.TrimPrefix(r.URL.Path, "/reaction/remove/")
	err := h.service.DeleteReaction(r.Context(), userId, id)
	if err != nil {
		if err.Error() == "user is not the owner of the reaction" {
			error_response.Write(w, http.StatusForbidden, "FORBIDDEN", "User is not the owner of the reaction")
			return
		}
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
