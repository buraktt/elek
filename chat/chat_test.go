package chat_test

import (
	"elek/api/chat"
	"testing"
)

func TestChat(t *testing.T) {
	// This is a dummy test to check if the package can be built.
	_ = chat.NewHandler(nil)
}
