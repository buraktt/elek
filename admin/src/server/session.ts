import { randomBytes } from "crypto";
import { db } from "./db";

export interface Session {
  _id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}

const SESSION_DURATION = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

export async function createSession(userId: string): Promise<string> {
  const sessionId = randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION);

  const session: Omit<Session, "_id"> & { _id: string } = {
    _id: sessionId,
    userId,
    createdAt: now,
    expiresAt,
  };

  await db.collection("sessions").insertOne(session as any);

  return sessionId;
}

export async function validateSession(
  sessionId: string
): Promise<string | null> {
  try {
    const session = (await db.collection("sessions").findOne({
      _id: sessionId,
      expiresAt: { $gt: new Date() },
    } as any)) as Session | null;

    if (!session) {
      return null;
    }

    // Update session expiry on access (sliding expiration)
    const newExpiresAt = new Date(Date.now() + SESSION_DURATION);
    await db
      .collection("sessions")
      .updateOne({ _id: sessionId } as any, {
        $set: { expiresAt: newExpiresAt },
      });

    return session.userId;
  } catch (error) {
    console.error("Error validating session:", error);
    return null;
  }
}

export async function destroySession(sessionId: string): Promise<void> {
  try {
    await db.collection("sessions").deleteOne({ _id: sessionId } as any);
  } catch (error) {
    console.error("Error destroying session:", error);
  }
}

export async function cleanupExpiredSessions(): Promise<void> {
  try {
    const result = await db.collection("sessions").deleteMany({
      expiresAt: { $lt: new Date() },
    });
    console.log(`Cleaned up ${result.deletedCount} expired sessions`);
  } catch (error) {
    console.error("Error cleaning up expired sessions:", error);
  }
}
