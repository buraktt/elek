package queue

import (
	"log"
)

func (c *Consumer) resetVoteVectors(message map[string]interface{}) error {
	log.Println("Resetting vote vectors...")

	err := c.qdrantService.ResetVotesCollection()
	if err != nil {
		log.Printf("Failed to reset votes collection: %v", err)
		return err
	}

	log.Println("Successfully reset votes collection.")

	users, err := c.voteRepo.GetDistinctUsers()
	if err != nil {
		log.Printf("Failed to get distinct users: %v", err)
		return err
	}

	log.Printf("Found %d users to sync.", len(users))

	for _, userId := range users {
		err := c.publisher.Publish("syncVoteVectors", map[string]interface{}{
			"userId": userId,
		})
		if err != nil {
			log.Printf("Failed to publish syncVoteVectors task for user %s: %v", userId, err)
			// continue to next user
		} else {
			log.Printf("Successfully published syncVoteVectors task for user %s", userId)
		}
	}

	log.Println("Finished publishing sync tasks.")
	return nil
}
