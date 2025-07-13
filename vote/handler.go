package vote

import (
	"encoding/json"
	"net/http"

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

func (h *Handler) SaveVote(w http.ResponseWriter, r *http.Request) {
	var req struct {
		QuestionId string `json:"questionId"`
		CategoryId string `json:"categoryId"`
		ChoiceId   string `json:"choiceId"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	err := h.service.SaveVote(userId, req.QuestionId, req.CategoryId, req.ChoiceId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Internal server error")
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Category string `json:"category"`
		Question string `json:"question"`
		Choice   string `json:"choice"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	// For now, user is hardcoded. In a real application, this would come from the authenticated user.
	user := "user_id"

	id, err := h.service.Create(user, req.Category, req.Question, req.Choice)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "Internal server error")
		return
	}

	json.NewEncoder(w).Encode(map[string]string{"id": id})
}
