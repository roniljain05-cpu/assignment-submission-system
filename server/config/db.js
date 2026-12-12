import mongoose from 'mongoose';
export default async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  await mongoose.connect(process.env.MONGODB_URI);
  if (process.env.NODE_ENV === 'production' && mongoose.connection.name !== 'campusdesk') {
    await mongoose.disconnect();
    throw new Error('Production MONGODB_URI must target the campusdesk database');
  }
  console.log(`MongoDB connected${process.env.NODE_ENV === 'production' ? ' to campusdesk' : ''}`);
}
