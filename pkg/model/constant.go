package model

var (
	UserVoteCountCacheKey  = "user:%s:vote_count"
	UserBadgeCacheKey      = "user:%s:badge"
	SimilarityCacheKey     = "similarity:%s:%s"
	UserCategoriesCacheKey = "user:%s:categories"
	UserFiltersCacheKey    = "user:%s:filters"
)

const (
	BadgeVoteNotAllowed = "kurtlu"
	BadgeModerator      = "origamici"
)
