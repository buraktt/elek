import { getRandomQuestion } from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/random-question")({
  server: {
    handlers: {
      POST: withAuth(async () => {
        try {
          const question = await getRandomQuestion();
          if (!question) {
            return json(
              { error: "No questions available" },
              { status: 404 }
            );
          }

          return json(question);
        } catch (error) {
          console.error("Error in /api/random-question:", error);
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