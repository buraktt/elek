import { getChat, getChatMessages } from "@/server/chats";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/chat/$chatId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { chatId } = params;
          const chat = await getChat(chatId);

          if (!chat) {
            return json({ error: "Chat not found" }, { status: 404 });
          }

          const messages = await getChatMessages(chatId);

          return json({
            ...chat,
            messages,
          });
        } catch (error) {
          console.error("Error in GET /api/chat/$chatId:", error);
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Internal server error",
            },
            { status: 500 }
          );
        }
      }),
    },
  },
});