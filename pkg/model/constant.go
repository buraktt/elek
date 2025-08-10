package model

var (
	UserVoteCountCacheKey  = "user:%s:vote_count"
	UserBadgeCacheKey      = "user:%s:badge"
	SimilarityCacheKey     = "similarity:%s:%s"
	UserCategoriesCacheKey = "user:%s:categories"
)

const (
	BadgeVoteNotAllowed = "voteNotAllowed"
	BadgeUnlimitedVotes = "unlimitedVotes"
)
