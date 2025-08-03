package blockeduserhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/service"
	"encoding/json"
	"net/http"

	"elek/api/error_response"
)

type BlockedUserHandlerInterface interface {
	BlockUser(w http.ResponseWriter, r *http.Request)
	ListBlockedUsers(w http.ResponseWriter, r *http.Request)
	RemoveBlock(w http.ResponseWriter, r *http.Request)
}

type BlockedUserHandler struct {
	svc service.ServiceInterface
}

func New(service service.ServiceInterface) BlockedUserHandlerInterface {
	return &BlockedUserHandler{
		svc: service,
	}
}

func (h *BlockedUserHandler) BlockUser(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userID := r.Context().Value("userId").(string)

	var req model.BlockUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if err := h.svc.BlockedUser().BlockUser(userID, req.BlockedUserID); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", "user may be blocked before")
		return
	}

	w.WriteHeader(http.StatusOK)
}

func (h *BlockedUserHandler) ListBlockedUsers(w http.ResponseWriter, r *http.Request) {
	before := r.URL.Query().Get("before")
	after := r.URL.Query().Get("after")

	if after != "" {
		before = ""
	}

	userID := r.Context().Value("userId").(string)

	blockedUsers, err := h.svc.BlockedUser().GetBlockedUsers(userID, before, after, 10)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(blockedUsers)
}

func (h *BlockedUserHandler) RemoveBlock(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userID := r.Context().Value("userId").(string)

	var req model.BlockUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	if err := h.svc.BlockedUser().RemoveBlock(userID, req.BlockedUserID); err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	w.WriteHeader(http.StatusOK)
}
