package vote

import (
	"encoding/json"
	"log"
	"net/http"

	"elek/api/error_response"
)

type VoteHandler struct {
	service VoteService
}

func NewHandler(service VoteService) *VoteHandler {
	return &VoteHandler{
		service: service,
	}
}

func (h *VoteHandler) SaveVote(w http.ResponseWriter, r *http.Request) {
	var req SaveVoteRequest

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
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *VoteHandler) GetMyVotes(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "UNAUTHORIZED", "Unauthorized")
		return
	}

	before := r.URL.Query().Get("before")

	votes, err := h.service.GetMyVotes(userId, before, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(votes)
}

func (h *VoteHandler) GetVoters(w http.ResponseWriter, r *http.Request) {
	choiceId := r.PathValue("choiceId")
	if choiceId == "" {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_PARAM", "Invalid choiceId")
		return
	}

	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}
	userId := r.Context().Value("userId").(string)

	voters, err := h.service.GetVoters(userId, choiceId, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(voters)
}

func (h *VoteHandler) Similarity(w http.ResponseWriter, r *http.Request) {

	currentUserId := r.Context().Value("userId").(string)
	userId := r.URL.Path[len("/vote/") : len(r.URL.Path)-len("/similarity")]

	log.Printf("Calculating similarity between current user %s and user %s", currentUserId, userId)

	user, err := h.service.GetSimilarity(currentUserId, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}
