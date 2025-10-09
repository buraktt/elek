package ratelimit

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"elek/api/pkg/model"

	"github.com/alicebob/miniredis/v2"
	"github.com/go-redis/redis/v8"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/suite"
)

type RateLimitTestSuite struct {
	suite.Suite
	mr *miniredis.Miniredis
}

func (suite *RateLimitTestSuite) SetupTest() {
	var err error
	suite.mr, err = miniredis.Run()
	suite.Require().NoError(err)

	// Set global variables for test
	client = redis.NewClient(&redis.Options{Addr: suite.mr.Addr()})
	enabled = true
	reqLimit = 2
	window = 60 * time.Second
	redisTimeout = 200 * time.Millisecond
}

func (suite *RateLimitTestSuite) TearDownTest() {
	suite.mr.Close()
	client = nil
	enabled = false
}

func (suite *RateLimitTestSuite) TestWithRateLimit_Disabled() {
	// Test when disabled
	enabled = false
	client = nil

	called := false
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		called = true
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimit(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	assert.True(suite.T(), called)
	assert.Equal(suite.T(), http.StatusOK, rr.Code)
}

func (suite *RateLimitTestSuite) TestWithRateLimit_IP_FirstRequest() {
	called := false
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		called = true
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimit(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"
	rr := httptest.NewRecorder()

	handler.ServeHTTP(rr, req)

	assert.True(suite.T(), called)
	assert.Equal(suite.T(), http.StatusOK, rr.Code)
}

func (suite *RateLimitTestSuite) TestWithRateLimit_IP_SecondRequest() {
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimit(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"

	// First request
	rr1 := httptest.NewRecorder()
	handler.ServeHTTP(rr1, req)
	assert.Equal(suite.T(), http.StatusOK, rr1.Code)

	// Second request
	rr2 := httptest.NewRecorder()
	handler.ServeHTTP(rr2, req)
	assert.Equal(suite.T(), http.StatusOK, rr2.Code)
}

func (suite *RateLimitTestSuite) TestWithRateLimit_IP_OverLimit() {
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimit(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"

	// First request
	rr1 := httptest.NewRecorder()
	handler.ServeHTTP(rr1, req)
	assert.Equal(suite.T(), http.StatusOK, rr1.Code)

	// Second request
	rr2 := httptest.NewRecorder()
	handler.ServeHTTP(rr2, req)
	assert.Equal(suite.T(), http.StatusOK, rr2.Code)

	// Third request - over limit
	rr3 := httptest.NewRecorder()
	handler.ServeHTTP(rr3, req)
	assert.Equal(suite.T(), http.StatusTooManyRequests, rr3.Code)
	assert.Equal(suite.T(), "60", rr3.Header().Get("Retry-After"))
}

func (suite *RateLimitTestSuite) TestWithRateLimit_User() {
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimit(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"
	ctx := context.WithValue(req.Context(), model.UserIDKey, "user123")
	req = req.WithContext(ctx)

	// First request
	rr1 := httptest.NewRecorder()
	handler.ServeHTTP(rr1, req)
	assert.Equal(suite.T(), http.StatusOK, rr1.Code)

	// Second request
	rr2 := httptest.NewRecorder()
	handler.ServeHTTP(rr2, req)
	assert.Equal(suite.T(), http.StatusOK, rr2.Code)

	// Third - over
	rr3 := httptest.NewRecorder()
	handler.ServeHTTP(rr3, req)
	assert.Equal(suite.T(), http.StatusTooManyRequests, rr3.Code)
}

func (suite *RateLimitTestSuite) TestWithRateLimit_XForwardedFor() {
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimit(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"
	req.Header.Set("X-Forwarded-For", "192.168.1.1")

	// First request
	rr1 := httptest.NewRecorder()
	handler.ServeHTTP(rr1, req)
	assert.Equal(suite.T(), http.StatusOK, rr1.Code)

	// Second
	rr2 := httptest.NewRecorder()
	handler.ServeHTTP(rr2, req)
	assert.Equal(suite.T(), http.StatusOK, rr2.Code)

	// Third
	rr3 := httptest.NewRecorder()
	handler.ServeHTTP(rr3, req)
	assert.Equal(suite.T(), http.StatusTooManyRequests, rr3.Code)
}

func (suite *RateLimitTestSuite) TestWithRateLimitHandler_IP_OverLimit() {
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})

	handler := WithRateLimitHandler(next)

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.RemoteAddr = "127.0.0.1:1234"

	// First request
	rr1 := httptest.NewRecorder()
	handler.ServeHTTP(rr1, req)
	assert.Equal(suite.T(), http.StatusOK, rr1.Code)

	// Second request
	rr2 := httptest.NewRecorder()
	handler.ServeHTTP(rr2, req)
	assert.Equal(suite.T(), http.StatusOK, rr2.Code)

	// Third request - over limit
	rr3 := httptest.NewRecorder()
	handler.ServeHTTP(rr3, req)
	assert.Equal(suite.T(), http.StatusTooManyRequests, rr3.Code)
	assert.Equal(suite.T(), "60", rr3.Header().Get("Retry-After"))
}

func TestRateLimit(t *testing.T) {
	suite.Run(t, new(RateLimitTestSuite))
}
