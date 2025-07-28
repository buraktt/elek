package queue

import (
	"log"
)

func (c *Consumer) sendEmail(message map[string]interface{}) error {
	to, _ := message["to"].(string)
	subject, _ := message["subject"].(string)
	body, _ := message["body"].(string)
	from, _ := message["from"].(string)
	fromName, _ := message["fromName"].(string)

	log.Printf("Sending email to %s", to)

	return c.emailSvc.Send(to, subject, body, from, fromName)
}
