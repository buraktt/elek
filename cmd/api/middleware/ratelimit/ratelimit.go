package ratelimit

import (
	"context"
	"elek/api/pkg/model"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/go-redis/redis/v8"
)

var (
	client       *redis.Client
	reqLimit     int64         = 100
	window       time.Duration = 60 * time.Second
	enabled      bool          = false
	redisTimeout time.Duration = 200 * time.Millisecond
)

func init() {
	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		log.Println("REDIS_URL not set; rate limiter disabled")
		return
	}

	opts, err := redis.ParseURL(redisURL)
	if err != nil {
		log.Printf("failed to parse REDIS_URL: %v; rate limiter disabled", err)
		return
	}

	client = redis.NewClient(opts)
	ctx := context.Background()
	if err := client.Ping(ctx).Err(); err != nil {
		log.Printf("failed to ping redis: %v; rate limiter disabled", err)
		client = nil
		return
	}

	if v := os.Getenv("REDIS_RATE_LIMIT_REQS"); v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			reqLimit = n
		}
	}

	if v := os.Getenv("REDIS_RATE_LIMIT_WINDOW_SECONDS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			window = time.Duration(n) * time.Second
		}
	}

	if v := os.Getenv("REDIS_RATE_LIMIT_TIMEOUT_MS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			redisTimeout = time.Duration(n) * time.Millisecond
		}
	}

	enabled = true
	log.Printf("redis rate limiter enabled: limit=%d window=%s", reqLimit, window)
}

// WithRateLimit enforces a simple fixed-window rate limit backed by Redis.
// If the request context contains model.UserIDKey (set by auth middleware),
// the limit is applied per-user, otherwise it's applied per-IP.
func WithRateLimit(next http.HandlerFunc) http.HandlerFunc {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !enabled || client == nil {
			next.ServeHTTP(w, r)
			return
		}

		// Use request context only for identification; use a separate background
		// context with timeout for Redis operations so that client disconnects
		// or request cancellations won't cancel Redis commands.
		ctx := r.Context()
		redisCtx, cancel := context.WithTimeout(context.Background(), redisTimeout)
		defer cancel()
		var ident string
		if v := ctx.Value(model.UserIDKey); v != nil {
			ident = fmt.Sprintf("user:%v", v)
		} else {
			ip := r.Header.Get("X-Forwarded-For")
			if ip == "" {
				// Fall back to RemoteAddr
				var err error
				ip, _, err = net.SplitHostPort(r.RemoteAddr)
				if err != nil {
					ip = r.RemoteAddr
				}
			} else {
				parts := strings.Split(ip, ",")
				ip = strings.TrimSpace(parts[0])
			}
			ident = fmt.Sprintf("ip:%s", ip)
		}

		key := fmt.Sprintf(model.RateLimitCacheKey, ident)

		// First check the current count without incrementing
		cntStr, err := client.Get(redisCtx, key).Result()
		if err != nil && err != redis.Nil {
			// If Redis is unavailable, allow the request but log the error.
			log.Printf("redis get error: %v", err)
			next.ServeHTTP(w, r)
			return
		}

		var cnt int64
		if err == redis.Nil {
			// Key doesn't exist, this is the first request
			cnt = 0
		} else {
			cnt, err = strconv.ParseInt(cntStr, 10, 64)
			if err != nil {
				log.Printf("redis parse error: %v", err)
				next.ServeHTTP(w, r)
				return
			}
		}

		// Check if we're over the limit before incrementing
		if cnt >= reqLimit {
			w.Header().Set("Retry-After", strconv.Itoa(int(window.Seconds())))
			http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
			return
		}

		// Only increment if we're under the limit
		newCnt, err := client.Incr(redisCtx, key).Result()
		if err != nil {
			log.Printf("redis incr error: %v", err)
			next.ServeHTTP(w, r)
			return
		}

		if newCnt == 1 {
			// First hit in this window; set expiry
			if err := client.Expire(redisCtx, key, window).Err(); err != nil {
				log.Printf("redis expire error: %v", err)
			}
		}

		next.ServeHTTP(w, r)
	})
}

// WithRateLimitHandler wraps an http.Handler so all requests (including unmatched
// routes that produce 404) pass through the rate limiter.
func WithRateLimitHandler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !enabled || client == nil {
			next.ServeHTTP(w, r)
			return
		}

		ctx := r.Context()
		redisCtx, cancel := context.WithTimeout(context.Background(), redisTimeout)
		defer cancel()
		var ident string
		if v := ctx.Value(model.UserIDKey); v != nil {
			ident = fmt.Sprintf("user:%v", v)
		} else {
			ip := r.Header.Get("X-Forwarded-For")
			if ip == "" {
				// Fall back to RemoteAddr
				var err error
				ip, _, err = net.SplitHostPort(r.RemoteAddr)
				if err != nil {
					ip = r.RemoteAddr
				}
			} else {
				parts := strings.Split(ip, ",")
				ip = strings.TrimSpace(parts[0])
			}
			ident = fmt.Sprintf("ip:%s", ip)
		}

		key := fmt.Sprintf(model.RateLimitCacheKey, ident)

		// First check the current count without incrementing
		cntStr, err := client.Get(redisCtx, key).Result()
		if err != nil && err != redis.Nil {
			log.Printf("redis get error: %v", err)
			next.ServeHTTP(w, r)
			return
		}

		var cnt int64
		if err == redis.Nil {
			// Key doesn't exist, this is the first request
			cnt = 0
		} else {
			cnt, err = strconv.ParseInt(cntStr, 10, 64)
			if err != nil {
				log.Printf("redis parse error: %v", err)
				next.ServeHTTP(w, r)
				return
			}
		}

		// Check if we're over the limit before incrementing
		if cnt >= reqLimit {
			w.Header().Set("Retry-After", strconv.Itoa(int(window.Seconds())))
			http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
			return
		}

		// Only increment if we're under the limit
		newCnt, err := client.Incr(redisCtx, key).Result()
		if err != nil {
			log.Printf("redis incr error: %v", err)
			next.ServeHTTP(w, r)
			return
		}

		if newCnt == 1 {
			if err := client.Expire(redisCtx, key, window).Err(); err != nil {
				log.Printf("redis expire error: %v", err)
			}
		}

		next.ServeHTTP(w, r)
	})
}
