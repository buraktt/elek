package chat

import (
	"elek/api/error_response"
	"encoding/json"
	"net/http"
	"strings"
)

type ChatHandler struct {
	service ChatService
}

func NewHandler(service ChatService) *ChatHandler {
	return &ChatHandler{
		service: service,
	}
}

type CreateChatRequest struct {
	Participants []string `json:"participants"`
}

func (h *ChatHandler) CreateChat(w http.ResponseWriter, r *http.Request) {
	var req CreateChatRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body")
		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	participants := append(req.Participants, userId)

	chat, err := h.service.CreateChat(r.Context(), participants)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create chat")
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(chat)
}

func (h *ChatHandler) GetChat(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, "/chat/")

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	chat, err := h.service.GetChat(r.Context(), id, userId)
	if err != nil {
		error_response.Write(w, http.StatusNotFound, "not_found", "chat not found")
		return
	}

	json.NewEncoder(w).Encode(chat)
}

func (h *ChatHandler) GetMessages(w http.ResponseWriter, r *http.Request) {
	chatID := strings.TrimPrefix(r.URL.Path, "/chat/")
	chatID = strings.TrimSuffix(chatID, "/messages")

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	_, err := h.service.GetChat(r.Context(), chatID, userId)
	if err != nil {
		error_response.Write(w, http.StatusNotFound, "not_found", "chat not found")
		return
	}

	var before *string
	if beforeStr := r.URL.Query().Get("before"); beforeStr != "" {
		before = &beforeStr
	}

	messages, err := h.service.GetMessages(r.Context(), chatID, before)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not get messages")
		return
	}

	json.NewEncoder(w).Encode(messages)
}

type CreateMessageRequest struct {
	Content string `json:"content"`
}

func (h *ChatHandler) GetChats(w http.ResponseWriter, r *http.Request) {
	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	var before *string
	if beforeStr := r.URL.Query().Get("before"); beforeStr != "" {
		before = &beforeStr
	}

	chats, err := h.service.GetChats(r.Context(), userId, before)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not get chats")
		return
	}

	json.NewEncoder(w).Encode(chats)
}

func (h *ChatHandler) UpdateLastViewedAt(w http.ResponseWriter, r *http.Request) {
	chatID := strings.TrimPrefix(r.URL.Path, "/chat/")
	chatID = strings.TrimSuffix(chatID, "/view")

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	err := h.service.UpdateLastViewedAt(r.Context(), chatID, userId)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not update last viewed")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *ChatHandler) CreateMessage(w http.ResponseWriter, r *http.Request) {
	chatID := strings.TrimPrefix(r.URL.Path, "/chat/")
	chatID = strings.TrimSuffix(chatID, "/messages/create")

	var req CreateMessageRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "invalid_request", "invalid request body")
		return
	}

	userId, ok := r.Context().Value("userId").(string)
	if !ok {
		error_response.Write(w, http.StatusUnauthorized, "unauthorized", "unauthorized")
		return
	}

	_, err := h.service.GetChat(r.Context(), chatID, userId)
	if err != nil {
		error_response.Write(w, http.StatusNotFound, "not_found", "chat not found")
		return
	}

	message, err := h.service.CreateMessage(r.Context(), chatID, userId, req.Content)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "internal_error", "could not create message")
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(message)
}
