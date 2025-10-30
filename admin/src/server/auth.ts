import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { connectToDatabase } from "./db";

export interface User {
  _id: string;
  name: string;
  roles: string[];
  isActive: boolean;
}

export interface Identity {
  _id: string;
  provider: string;
  identity: string;
  user: string;
  password: string;
}

export interface AuthResult {
  success: boolean;
  user?: User;
  error?: string;
}

export async function verifyPassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function findUserByEmail(
  email: string
): Promise<{ user: User; identity: Identity } | null> {
  const { db } = await connectToDatabase();

  try {
    // Query identities collection for the email
    const identity = (await db.collection("identities").findOne({
      provider: "email",
      identity: email,
    })) as Identity | null;

    if (!identity) {
      console.log("Identity not found for email:", email);
      return null;
    }

    console.log("Found identity, user ID:", identity.user);

    // Try to find user by the string ID first (in case it's stored as string)
    let user = (await db.collection("users").findOne({
      _id: identity.user as any,
    })) as User | null;

    // If not found, try with ObjectId
    if (!user && typeof identity.user === "string") {
      try {
        user = (await db.collection("users").findOne({
          _id: new ObjectId(identity.user),
        })) as User | null;
      } catch (e) {
        console.log(
          "ObjectId conversion failed, user might be stored as string"
        );
      }
    }

    if (!user) {
      console.log("User not found with ID:", identity.user);
      return null;
    }

    console.log("Found user:", user.name, "Active:", user.isActive);
    return { user: formatUser(user), identity };
  } catch (error) {
    console.error("Error finding user by email:", error);
    return null;
  }
}

export async function authenticateUser(
  email: string,
  password: string
): Promise<AuthResult> {
  try {
    const result = await findUserByEmail(email);

    if (!result) {
      return {
        success: false,
        error: "Invalid email or password",
      };
    }

    const { user, identity } = result;

    if (!user.isActive) {
      return {
        success: false,
        error: "User account is inactive",
      };
    }

    // Check if user has admin role
    if (!user.roles.includes("admin")) {
      return {
        success: false,
        error: "Only users with admin role can login",
      };
    }

    const isPasswordValid = await verifyPassword(password, identity.password);

    if (!isPasswordValid) {
      return {
        success: false,
        error: "Invalid email or password",
      };
    }

    return {
      success: true,
      user,
    };
  } catch (error) {
    console.error("Error authenticating user:", error);
    return {
      success: false,
      error: "An error occurred during authentication",
    };
  }
}

export function formatUser(user: any): User {
  return {
    _id: user._id?.toString?.() || user._id,
    name: user.name,
    roles: user.roles || [],
    isActive: user.isActive,
  };
}
