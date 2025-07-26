package following

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/mock"
	"go.mongodb.org/mongo-driver/bson/primitive"

	"elek/api/auth"
	"elek/api/identity"
)

type mockFollowingService struct {
	mock.Mock
}

func (m *mockFollowingService) Follow(ctx context.Context, user, parent primitive.ObjectID, aType FollowingType) error {
	args := m.Called(ctx, user, parent, aType)
	return args.Error(0)
}

func (m *mockFollowingService) Unfollow(ctx context.Context, user, parent primitive.ObjectID) error {
	args := m.Called(ctx, user, parent)
	return args.Error(0)
}

func TestFollowingHandler_Follow(t *testing.T) {
	service := new(mockFollowingService)
	handler := NewFollowingHandler(service)

	user := &identity.User{ID: primitive.NewObjectID()}
	parent := primitive.NewObjectID()
	aType := FollowingTypeUser

	service.On("Follow", mock.Anything, user.ID, parent, aType).Return(nil)

	body, _ := json.Marshal(followRequest{
		Parent: parent.Hex(),
		Type:   aType,
	})
	req := httptest.NewRequest(http.MethodPost, "/following/follow", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), auth.UserContextKey, user))

	rr := httptest.NewRecorder()
	handler.follow(rr, req)

	assert.Equal(t, http.StatusNoContent, rr.Code)
	service.AssertExpectations(t)
}

func TestFollowingHandler_Unfollow(t *testing.T) {
	service := new(mockFollowingService)
	handler := NewFollowingHandler(service)

	user := &identity.User{ID: primitive.NewObjectID()}
	parent := primitive.NewObjectID()

	service.On("Unfollow", mock.Anything, user.ID, parent).Return(nil)

	body, _ := json.Marshal(followRequest{
		Parent: parent.Hex(),
	})
	req := httptest.NewRequest(http.MethodPost, "/following/unfollow", bytes.NewReader(body))
	req = req.WithContext(context.WithValue(req.Context(), auth.UserContextKey, user))

	rr := httptest.NewRecorder()
	handler.unfollow(rr, req)

	assert.Equal(t, http.StatusNoContent, rr.Code)
	service.AssertExpectations(t)
}

func TestFollowingHandler_RegisterRoutes(t *testing.T) {
	handler := NewFollowingHandler(nil)
	r := chi.NewRouter()
	handler.RegisterRoutes(r)

	routes := r.Routes()
	assert.Len(t, routes, 2)
	assert.Equal(t, "/following/follow", routes[0].Pattern)
	assert.Equal(t, "/following/unfollow", routes[1].Pattern)
}
