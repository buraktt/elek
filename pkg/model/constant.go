package model

// ContextKey is a custom type for context keys to avoid collisions
type ContextKey string

// UserIDKey is the context key for user ID
const UserIDKey ContextKey = "userId"

var (
	UserVoteCountCacheKey   = "user:%s:vote_count"
	UserBadgeCacheKey       = "user:%s:badge"
	SimilarityCacheKey      = "similarity:%s:%s"
	UserFiltersCacheKey     = "user:%s:filters"
	UserFollowedIdsCacheKey = "user:%s:followed_ids"
	RateLimitCacheKey       = "rate:%s"
)

const (
	BadgeVoteNotAllowed = "kurtlu"
	BadgeModerator      = "origamici"
)

const (
	DailyVoteLimit = 100
)

const (
	ID_FIELD_NAME         = "_id"
	CREATED_AT_FIELD_NAME = "createdAt"
	UPDATED_AT_FIELD_NAME = "updatedAt"
	USER_FIELD_NAME       = "user"
)
