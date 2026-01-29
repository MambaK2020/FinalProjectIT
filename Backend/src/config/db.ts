import mongoose from "mongoose";

export async function connectDB(): Promise<void> {
  mongoose.set("strictQuery", true);

  const url = process.env.MONGODB_URL;
  const dbName = process.env.DB_NAME;
  if (!url) throw new Error("MONGODB_URL is not set in .env");
  if (!dbName) throw new Error("DB_NAME is not set in .env");

  const safe = new URL(url);
  if (safe.password) safe.password = "***";
  console.log("[Mongo] host/db:", safe.host, dbName);

  await mongoose.connect(url, {
    dbName,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });
  console.log("[Mongo] connected");

  process.on("SIGINT", async () => {
    await mongoose.connection.close();
    console.log("[Mongo] connection closed");
    process.exit(0);
  });
}