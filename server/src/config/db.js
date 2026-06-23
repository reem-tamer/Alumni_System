import mongoose from "mongoose";

const connectDB = async () => {
  const uri = process.env.DB_URI;

  if (!uri) {
    throw new Error("Missing DB_URI in environment variables");
  }

  await mongoose.connect(uri, {
    dbName: process.env.DB_NAME || undefined,
  });

  const { host, name } = mongoose.connection;
  console.log(`MongoDB connected: ${host}/${name}`);
};

export default connectDB;
