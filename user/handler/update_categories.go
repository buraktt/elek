package user_handler

import (
	"encoding/json"
	"net/http"

	"elek/api/error_response"
	"elek/api/user"
)

type UpdateCategoriesRequest struct {
	Categories []user.UserCategoryInput `json:"categories"`
}

func (h *Handler) UpdateCategories(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		error_response.Write(w, http.StatusMethodNotAllowed, "INVALID_REQUEST_METHOD", "Invalid request method")
		return
	}

	userId := r.Context().Value("userId").(string)

	var req UpdateCategoriesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		error_response.Write(w, http.StatusBadRequest, "INVALID_REQUEST_BODY", "Invalid request body")
		return
	}

	resp, err := h.service.UpdateCategories(userId, req.Categories)
	if err != nil {
		error_response.Write(w, http.StatusInternalServerError, "INTERNAL_SERVER_ERROR", err.Error())
		return
	}

	var meCategories []user.MeUserCategory
	for _, c := range resp.Categories {
		meCategories = append(meCategories, user.MeUserCategory{
			UserCategoryBase: user.UserCategoryBase{
				ID:       c.ID,
				IsActive: c.IsActive,
			},
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(meCategories)
}
