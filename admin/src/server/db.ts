import { Db, MongoClient } from "mongodb";

let cachedDb: Db | null = null;
let cachedClient: MongoClient | null = null;

export async function connectToDatabase(): Promise<{
  db: Db;
  client: MongoClient;
}> {
  if (cachedDb && cachedClient) {
    return { db: cachedDb, client: cachedClient };
  }

  const mongoUri = process.env.MONGO_URI;
  const dbName = process.env.DB_NAME;

  if (!mongoUri || !dbName) {
    throw new Error("MONGO_URI and DB_NAME environment variables are required");
  }

  const client = new MongoClient(mongoUri);
  await client.connect();

  const db = client.db(dbName);
  cachedDb = db;
  cachedClient = client;

  // Create TTL index on sessions collection for automatic cleanup
  await db.collection("sessions").createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
  );

  return { db, client };
}

// Export the database instance directly for convenience
export const { db } = await connectToDatabase();

export async function closeDatabase(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
  }
}
