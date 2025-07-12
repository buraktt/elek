package user

import "regexp"

type Service interface {
	Identify(email string) error
}

type service struct{}

func NewService() Service {
	return &service{}
}

func (s *service) Identify(email string) error {
	if !isEmailValid(email) {
		return &ErrInvalidEmail{}
	}
	return nil
}

func isEmailValid(email string) bool {
	// A simple regex for email validation
	emailRegex := regexp.MustCompile(`^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,4}$`)
	return emailRegex.MatchString(email)
}

type ErrInvalidEmail struct{}

func (e *ErrInvalidEmail) Error() string {
	return "invalid email"
}
