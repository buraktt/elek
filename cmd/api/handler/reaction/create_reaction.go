package reactionhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"elek/api/pkg/util/http_util"
	"encoding/json"
	"net/http"
)

type CreateReactionRequest struct {
	Type     string `json:"type"`
	Parent   string `json:"parent"`
	Reaction string `json:"reaction"`
}

func (h *ReactionHandler) CreateReaction(w http.ResponseWriter, r *http.Request) {
	if !http_util.CheckMethod(w, r, http.MethodPost) {
		return
	}
	userId, ok := r.Context().Value("userId").(string)
	if !ok || userId == "" {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized", nil)
		return
	}

	var req CreateReactionRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST", "Invalid request body", nil)
		return
	}

	reactionResponse, err := h.svc.Reaction().CreateReaction(r.Context(), userId, model.ReactionType(req.Type), req.Parent, model.ReactionEnum(req.Reaction))
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(reactionResponse)
}
