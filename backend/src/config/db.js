import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error(
      'MONGODB_URI is missing in backend/.env. Please configure your MongoDB Atlas connection string.'
    );
  }

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`MongoDB Atlas connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}
