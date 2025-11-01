import { withAuth } from "@/server/requireAuthMiddleware";
import { getAvailablePlatforms } from "@/server/device-tokens";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/device-tokens/platforms")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          const platforms = await getAvailablePlatforms();
          return json(platforms);
        } catch (error) {
          console.error("Error in /api/device-tokens/platforms:", error);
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