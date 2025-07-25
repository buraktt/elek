package vote

import (
	"encoding/json"
	"net/http"
	"os"
	"time"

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

	voters, err := h.service.GetVoters(choiceId, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}
	var getVotersUsers []GetVotersUser
	for _, user := range voters {
		age := 0
		if user.Birthdate != nil {
			now := time.Now()
			age = now.Year() - user.Birthdate.Year()
			if now.YearDay() < user.Birthdate.YearDay() {
				age--
			}
		}

		var profileImage string
		if user.ProfileImage != "" {
			profileImage = os.Getenv("S3_PUBLIC_URL") + "/" + user.ProfileImage
		}

		getVotersUsers = append(getVotersUsers, GetVotersUser{
			ID:           user.ID,
			Name:         user.Name,
			ProfileImage: profileImage,
			Age:          age,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(getVotersUsers)
}
