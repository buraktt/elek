import { createServerFn } from "@tanstack/react-start";
import { authenticateUser } from "./auth";

export const loginServerFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    if (!input || typeof input !== "object") {
      throw new Error("Invalid input");
    }
    const data = input as { email?: unknown; password?: unknown };
    if (typeof data.email !== "string" || typeof data.password !== "string") {
      throw new Error("Email and password must be strings");
    }
    return { email: data.email, password: data.password };
  })
  .handler(async ({ data }) => {
    console.log("Login attempt for email:", data.email);
    const result = await authenticateUser(data.email, data.password);
    console.log(
      "Authentication result:",
      result.success ? "SUCCESS" : "FAILED",
      result.error
    );

    if (!result.success) {
      throw new Error(result.error || "Authentication failed");
    }

    return result.user;
  });

export const logoutServerFn = createServerFn({ method: "POST" }).handler(
  async () => {
    return { success: true };
  }
);

export const getCurrentUserServerFn = createServerFn({ method: "GET" }).handler(
  async () => {
    return null;
  }
);
