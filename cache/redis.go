package cache

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/go-redis/redis/v8"
)

type Service interface {
	Get(ctx context.Context, key string) (string, error)
	Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error
}

type redisService struct {
	client *redis.Client
}

func NewRedisService(client *redis.Client) Service {
	return &redisService{client: client}
}

func (s *redisService) Get(ctx context.Context, key string) (string, error) {
	return s.client.Get(ctx, key).Result()
}

func (s *redisService) Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error {
	return s.client.Set(ctx, key, value, expiration).Err()
}

func NewRedisClient(addr string) (*redis.Client, error) {
	opt, _ := redis.ParseURL(addr)
	if opt == nil {
		return nil, errors.New("invalid Redis URL")
	}
	rdb := redis.NewClient(opt)

	_, err := rdb.Ping(context.Background()).Result()
	if err != nil {
		return nil, err
	}

	log.Default().Printf("Connected to Redis at %s", opt.Addr)

	return rdb, nil
}
