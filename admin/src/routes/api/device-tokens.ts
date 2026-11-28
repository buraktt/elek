import { getDeviceTokensList, DeviceTokenListFilters } from "@/server/device-tokens";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { withAuth } from "@/server/requireAuthMiddleware";

export const Route = createFileRoute("/api/device-tokens")({
  server: {
    handlers: {
      POST: withAuth(async ({ request }) => {
        try {
          const { page = 1, pageSize = 20, filters } = await request.json();

          const result = await getDeviceTokensList(
            page,
            pageSize,
            filters as DeviceTokenListFilters
          );

          return json(result);
        } catch (error) {
          console.error("Error in /api/device-tokens:", error);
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