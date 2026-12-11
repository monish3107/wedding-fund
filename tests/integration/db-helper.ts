import mongoose from "mongoose";

/**
 * Integration tests need a real MongoDB. Provide MONGODB_TEST_URI (any disposable database),
 * otherwise mongodb-memory-server is tried (it downloads a mongod binary on first use).
 * If neither works the integration suites are skipped, not failed.
 */
let stop: (() => Promise<void>) | null = null;

export async function startTestDb(): Promise<boolean> {
  try {
    let uri = process.env.MONGODB_TEST_URI;
    if (!uri) {
      const { MongoMemoryServer } = await import("mongodb-memory-server");
      const server = await MongoMemoryServer.create();
      uri = server.getUri();
      stop = async () => {
        await server.stop();
      };
    }
    process.env.MONGODB_URI = uri;
    process.env.MONGODB_DB_NAME = `wedding_test_${Date.now()}`;
    process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-123456";
    const { connectDb } = await import("@/lib/db");
    await connectDb();
    return true;
  } catch (e) {
    console.warn("[integration] no MongoDB available, skipping:", (e as Error).message.split("\n")[0]);
    return false;
  }
}

export async function stopTestDb() {
  try {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  } finally {
    if (stop) await stop();
  }
}

export async function resetDb() {
  const cols = await mongoose.connection.db!.collections();
  for (const c of cols) await c.deleteMany({});
}
