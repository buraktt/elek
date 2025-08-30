package userhandler

import (
	"elek/api/pkg/model"
	"elek/api/pkg/util/error_response"
	"encoding/json/v2"
	"net/http"
)

func (h *UserHandler) Register(w http.ResponseWriter, r *http.Request) {

	var req model.RegisterRequest
	if err := json.UnmarshalRead(r.Body, &req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body", nil)
		return
	}

	if _, err := h.svc.User().Register(r.Context(), req.Email); err != nil {
		switch err {
		case model.ErrInvalidEmail:
			error_response.Write(w, http.StatusBadRequest, "INVALID_EMAIL", "Invalid email address", nil)
		default:
			error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error(), nil)
		}
		return
	}

	w.WriteHeader(http.StatusOK)
}
