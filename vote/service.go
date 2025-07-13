package vote

type Service interface {
	Create(user string, category string, question string, choice string) (string, error)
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

func (s *service) Create(user string, category string, question string, choice string) (string, error) {
	vote := &Vote{
		User:     user,
		Category: category,
		Question: question,
		Choice:   choice,
	}

	return s.repository.Create(vote)
}
