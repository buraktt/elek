import {
  deleteFollowing,
  getFollowing,
  updateFollowing,
} from "@/server/followings";
import { withAuth } from "@/server/requireAuthMiddleware";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/following/$followingId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { followingId } = params;
          const following = await getFollowing(followingId);

          if (!following) {
            return json({ error: "Following not found" }, { status: 404 });
          }

          return json(following);
        } catch (error) {
          console.error("Error in GET /api/following/$followingId:", error);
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
      PUT: withAuth(async ({ request, params }) => {
        try {
          const { followingId } = params;
          const data = await request.json();

          const updated = await updateFollowing(followingId, data);

          if (!updated) {
            return json({ error: "Following not found" }, { status: 404 });
          }

          return json(updated);
        } catch (error) {
          console.error("Error in PUT /api/following/$followingId:", error);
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
      DELETE: withAuth(async ({ params }) => {
        try {
          const { followingId } = params;
          await deleteFollowing(followingId);

          return json({ success: true });
        } catch (error) {
          console.error("Error in DELETE /api/following/$followingId:", error);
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