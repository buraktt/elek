package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *UserHandler) UpdateCommunicationSettings(w http.ResponseWriter, r *http.Request) {

	userId := r.Context().Value(model.UserIDKey).(string)

	var req model.UpdateCommunicationSettingsRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	resp, err := h.svc.User().UpdateCommunicationSettings(r.Context(), userId, req.ChatThreshold, req.NotifyOnPublish, req.NotifyOnFollow, req.NotifyOnReply, req.IsOnboarding)
	if err != nil {
		switch err {
		case model.ErrInvalidChatThreshold:
			error_response.Write(w, http.StatusBadRequest, "INVALID_CHAT_THRESHOLD", "Chat threshold must be between 0 and 100", nil)
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		}
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.MarshalWrite(w, resp)
}
