package vote

type Service interface {
	SaveVote(userId string, questionId string, categoryId string, choiceId string) error
	GetMyVotes(userId string, before string, limit int) ([]MyVote, error)
	FindByUserAndQuestion(userId string, questionId string) (*Vote, error)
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

func (s *service) GetMyVotes(userId string, before string, limit int) ([]MyVote, error) {
	return s.repository.GetMyVotes(userId, before, limit)
}

func (s *service) FindByUserAndQuestion(userId string, questionId string) (*Vote, error) {
	return s.repository.FindByUserAndQuestion(userId, questionId)
}
