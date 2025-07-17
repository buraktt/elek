package email

type Service interface {
	Send(to, subject, body, from, fromName string) error
}
