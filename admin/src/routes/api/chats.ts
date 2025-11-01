import { ChatListFilters, getChatsList } from "@/server/chats";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/chats")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
          const { page = 1, pageSize = 20, filters } = await request.json();

          const result = await getChatsList(
            page,
            pageSize,
            filters as ChatListFilters
          );

          return json(result);
        } catch (error) {
          console.error("Error in /api/chats:", error);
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