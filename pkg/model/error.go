package model

type ErrBlocked struct{}

func (e *ErrBlocked) Error() string {
	return "user is blocked"
}
