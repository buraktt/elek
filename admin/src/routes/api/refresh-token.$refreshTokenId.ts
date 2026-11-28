import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";
import { withAuth } from "@/server/requireAuthMiddleware";
import { getRefreshToken, deleteRefreshToken } from "@/server/refresh-tokens";

export const Route = createFileRoute("/api/refresh-token/$refreshTokenId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { refreshTokenId } = params as any;
          const rt = await getRefreshToken(refreshTokenId);
          if (!rt) return json({ error: "Not found" }, { status: 404 });
          return json(rt);
        } catch (error) {
          console.error("Error in /api/refresh-token GET:", error);
          return json(
            { error: error instanceof Error ? error.message : "Internal server error" },
            { status: 500 },
          );
        }
      }),
      DELETE: withAuth(async ({ params }) => {
        try {
          const { refreshTokenId } = params as any;
          await deleteRefreshToken(refreshTokenId);
          return json({ success: true });
        } catch (error) {
          console.error("Error in /api/refresh-token DELETE:", error);
          return json(
            { error: error instanceof Error ? error.message : "Internal server error" },
            { status: 500 },
          );
        }
      }),
    },
  },
});
