import { getActiveQuestionsCount } from "@/server/questions";
import { withAuth } from "@/server/requireAuthMiddleware";
import {
  getActiveUsersCount,
  getUsersCreatedLastWeekCount,
} from "@/server/users";
import { createFileRoute } from "@tanstack/react-router";
import { json } from "@tanstack/react-start";

export const Route = createFileRoute("/api/statistics")({
  server: {
    handlers: {
      GET: withAuth(async () => {
        try {
          // Get all statistics in parallel
          const [activeUsers, activeQuestions, usersLastWeek] =
            await Promise.all([
              getActiveUsersCount(),
              getActiveQuestionsCount(),
              getUsersCreatedLastWeekCount(),
            ]);

          return json({
            activeUsers,
            activeQuestions,
            usersCreatedLastWeek: usersLastWeek,
          });
        } catch (error) {
          console.error("Error in /api/statistics:", error);
          // Return mock data if database fails
          return json({
            activeUsers: 0,
            activeQuestions: 0,
            usersCreatedLastWeek: 0,
          });
        }
      }),
    },
  },
});
