package service

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/go-redis/redis/v8"
)

type CacheServiceInterface interface {
	Get(ctx context.Context, key string) (string, error)
	Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error
	Delete(ctx context.Context, key string) error
	Incr(ctx context.Context, key string) (int64, error)
	Expire(ctx context.Context, key string, expiration time.Duration) error
	SetSvc(svc ServiceInterface)
}

type cacheService struct {
	client *redis.Client
	svc    ServiceInterface
}

func NewCacheService(client *redis.Client) CacheServiceInterface {
	return &cacheService{client: client}
}

func (s *cacheService) Get(ctx context.Context, key string) (string, error) {
	return s.client.Get(ctx, key).Result()
}

func (s *cacheService) Set(ctx context.Context, key string, value interface{}, expiration time.Duration) error {
	return s.client.Set(ctx, key, value, expiration).Err()
}

func (s *cacheService) Delete(ctx context.Context, key string) error {
	return s.client.Del(ctx, key).Err()
}

func (s *cacheService) Incr(ctx context.Context, key string) (int64, error) {
	return s.client.Incr(ctx, key).Result()
}

func (s *cacheService) Expire(ctx context.Context, key string, expiration time.Duration) error {
	return s.client.Expire(ctx, key, expiration).Err()
}

func (s *cacheService) SetSvc(svc ServiceInterface) {
	s.svc = svc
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
