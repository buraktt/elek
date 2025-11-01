import { getChat, getChatMessages } from "@/server/chats";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/chat/$chatId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params, request }) => {
        try {
          const { chatId } = params;
          const url = new URL(request.url);
          const limit = url.searchParams.get("limit");
          const offset = url.searchParams.get("offset");

          const chat = await getChat(chatId);

          if (!chat) {
            return json({ error: "Chat not found" }, { status: 404 });
          }

          const messages = await getChatMessages(
            chatId,
            limit ? parseInt(limit) : undefined,
            offset ? parseInt(offset) : undefined
          );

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