import { getUnmoderatedQuestion } from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/questions/unmoderated")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          const question = await getUnmoderatedQuestion();

          if (!question) {
            return json(null, { status: 404 });
          }

          return json(question);
        } catch (error) {
          console.error("Error in /api/questions/unmoderated:", error);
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
