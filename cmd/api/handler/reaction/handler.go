package reactionhandler

import (
	"elek/api/error_response"
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"net/http"
	"strings"
)

type ReactionHandlerInterface interface {
	CreateReaction(w http.ResponseWriter, r *http.Request)
	DeleteReaction(w http.ResponseWriter, r *http.Request)
}

type ReactionHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) ReactionHandlerInterface {
	return &ReactionHandler{
		svc: service,
	}
}

type CreateReactionRequest struct {
	Type     string `json:"type"`
	Parent   string `json:"parent"`
	Reaction string `json:"reaction"`
}

func (h *ReactionHandler) CreateReaction(w http.ResponseWriter, r *http.Request) {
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

	reactionResponse, err := h.svc.Reaction().CreateReaction(r.Context(), userId, model.ReactionType(req.Type), req.Parent, model.ReactionEnum(req.Reaction))
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(reactionResponse)
}

func (h *ReactionHandler) DeleteReaction(w http.ResponseWriter, r *http.Request) {
	userId := r.Context().Value("userId").(string)
	if userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	id := strings.TrimPrefix(r.URL.Path, "/reaction/remove/")
	err := h.svc.Reaction().DeleteReaction(r.Context(), userId, id)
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
