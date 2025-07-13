package user

type UserError struct {
	Message string
	Code    int
}

func (e *UserError) Error() string {
	return e.Message
}

var (
	ErrInvalidBirthdate = &UserError{Message: "Invalid birthdate format", Code: 400}
	ErrUserTooYoung     = &UserError{Message: "User must be 18 or older", Code: 400}
	ErrInvalidOrientation = &UserError{Message: "Invalid orientation", Code: 400}
)
