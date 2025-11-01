import { withAuth } from "@/server/requireAuthMiddleware";
import { getIdentities } from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/identities")({
  server: {
    handlers: {
      GET: withAuth(async ({ request }) => {
        try {
          const url = new URL(request.url);
          const page = parseInt(url.searchParams.get("page") || "1");
          const pageSize = parseInt(url.searchParams.get("pageSize") || "20");
          const search = url.searchParams.get("search") || "";
          const provider = url.searchParams.get("provider") || "";
          const user = url.searchParams.get("user") || "";

          const filters = {
            search: search || undefined,
            provider: provider || undefined,
            user: user || undefined,
          };

          const result = await getIdentities(page, pageSize, filters);

          return json(result);
        } catch (error) {
          console.error("Error in GET /api/identities:", error);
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