package model

import "errors"

var (
	ErrInvalidEmail         = errors.New("invalid email")
	ErrInvalidCredentials   = errors.New("invalid credentials")
	ErrInvalidBirthdate     = errors.New("invalid birthdate format")
	ErrUserTooYoung         = errors.New("user must be 18 or older")
	ErrInvalidChatThreshold = errors.New("chat threshold must be between 0 and 100")
	ErrUserNotFound         = errors.New("user not found")
	ErrBadge                = errors.New("badge error")
	ErrBlocked              = errors.New("user is blocked")
	ErrCannotChatWithSelf   = errors.New("cannot create chat with self")
)

var (
	ErrCodeBadgeNotSatisfied = "BADGE_NOT_SATISFIED"
)
