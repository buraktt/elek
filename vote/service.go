package vote

type Service interface {
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
}

type service struct {
	repository Repository
}

func NewService(repository Repository) Service {
	return &service{
		repository: repository,
	}
}

func (s *service) SaveVote(userId string, questionId string, categoryId string, choiceId string) error {
	return s.repository.SaveVote(userId, questionId, categoryId, choiceId)
}
