import { withAuth } from "@/server/requireAuthMiddleware";
import { getDeviceToken, updateDeviceToken, deleteDeviceToken } from "@/server/device-tokens";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/device-token/$deviceTokenId")({
  server: {
    handlers: {
      GET: withAuth(async ({ params }) => {
        try {
          const { deviceTokenId } = params;
          const deviceToken = await getDeviceToken(deviceTokenId);

          if (!deviceToken) {
            return json({ error: "Device token not found" }, { status: 404 });
          }

          return json(deviceToken);
        } catch (error) {
          console.error("Error in GET /api/device-token/$deviceTokenId:", error);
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
          const { deviceTokenId } = params;
          const data = await request.json();

          const updated = await updateDeviceToken(deviceTokenId, data);

          if (!updated) {
            return json({ error: "Device token not found" }, { status: 404 });
          }

          return json(updated);
        } catch (error) {
          console.error("Error in PUT /api/device-token/$deviceTokenId:", error);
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
          const { deviceTokenId } = params;

          await deleteDeviceToken(deviceTokenId);

          return json({ success: true });
        } catch (error) {
          console.error("Error in DELETE /api/device-token/$deviceTokenId:", error);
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