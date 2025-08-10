package model

import "errors"

var (
	ErrInvalidEmail       = errors.New("invalid email")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrInvalidBirthdate   = errors.New("invalid birthdate format")
	ErrUserTooYoung       = errors.New("user must be 18 or older")
	ErrInvalidOrientation = errors.New("invalid orientation")
	ErrUserNotFound       = errors.New("user not found")
)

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

var (
	ErrBadge = errors.New("badge error")
)
