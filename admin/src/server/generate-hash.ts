/**
 * Utility script to generate bcrypt hashes for test users
 * Usage: node src/server/generate-hash.js
 */

import bcrypt from "bcryptjs";

async function generateHash(password: string) {
  const hash = await bcrypt.hash(password, 10);
  console.log("Password:", password);
  console.log("Bcrypt Hash:", hash);
  console.log("\nUse this hash in your MongoDB identities collection");
}

// Example usage - modify the password as needed
const testPassword = "password123";
generateHash(testPassword).catch(console.error);
