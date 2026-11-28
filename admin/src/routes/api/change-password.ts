import { withAuth } from "@/server/requireAuthMiddleware";
import { db } from "@/server/db";
import { verifyPassword, hashPassword } from "@/server/auth";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/change-password")({
  server: {
    handlers: {
      POST: withAuth(async ({ request, authUser }) => {
        try {
          const body = await request.json();
          const { currentPassword, newPassword } = body || {};

          if (!currentPassword || !newPassword) {
            return json({ error: "Both current and new passwords are required" }, { status: 400 });
          }

          // Find the email identity for this user
          const identity = await db.collection("identities").findOne({
            user: authUser._id,
            provider: "email",
          } as any);

          if (!identity) {
            return json({ error: "No email identity found for user" }, { status: 404 });
          }

          const isValid = await verifyPassword(currentPassword, identity.password);
          if (!isValid) {
            // Return 400 (bad request) for incorrect current password so client
            // can surface the error instead of treating it as an auth failure.
            return json({ error: "Current password is incorrect" }, { status: 400 });
          }

          const newHash = await hashPassword(newPassword);

          await db.collection("identities").updateOne(
            { _id: identity._id } as any,
            { $set: { password: newHash, updatedAt: new Date() } }
          );

          return json({ success: true });
        } catch (error) {
          console.error("Error in POST /api/change-password:", error);
          return json(
            { error: error instanceof Error ? error.message : "Internal server error" },
            { status: 500 }
          );
        }
      }),
    },
  },
});
