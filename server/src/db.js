import mongoose from "mongoose";

let memory;

/**
 * Connects to MONGODB_URI when provided (e.g. MongoDB Atlas). Without it,
 * starts a throwaway in-memory MongoDB so the project runs with zero setup.
 */
export async function connect(uri = process.env.MONGODB_URI) {
  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    memory = await MongoMemoryServer.create();
    uri = memory.getUri();
  }
  await mongoose.connect(uri);
  await mongoose.connection.syncIndexes();
  return { inMemory: !!memory };
}

export async function disconnect() {
  await mongoose.disconnect();
  await memory?.stop();
  memory = undefined;
}
