package model

import "errors"

var (
	ErrInvalidEmail       = errors.New("invalid email")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrInvalidBirthdate   = errors.New("invalid birthdate format")
	ErrUserTooYoung       = errors.New("user must be 18 or older")
	ErrInvalidOrientation = errors.New("invalid orientation")
	ErrUserNotFound       = errors.New("user not found")
	ErrBadge              = errors.New("badge error")
	ErrBlocked            = errors.New("user is blocked")
)

var (
	ErrCodeBadgeNotSatisfied = "BADGE_NOT_SATISFIED"
)
