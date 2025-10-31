import { getUnmoderatedQuestionsCount } from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions/unmoderated-count")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          const count = await getUnmoderatedQuestionsCount();
          return json({ count });
        } catch (error) {
          console.error("Error in /api/questions/unmoderated/count:", error);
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
