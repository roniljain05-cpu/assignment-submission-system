import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pool, { connectDB } from './config/db.js';
import logger from './middleware/logger.js';
import { notFound } from './middleware/errorHandler.js';
import errorHandler from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import assignmentRoutes from './routes/assignments.js';
import submissionRoutes from './routes/submissions.js';

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL?.split(',').map(x => x.trim()) || 'http://localhost:5173'
}));
app.use(express.json({ limit: '1mb' }));
app.use(logger);

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false
}));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      service: 'assignment-api',
      time: new Date().toISOString()
    });
  } catch (error) {
    console.error('Database health check failed:', error.message);
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      service: 'assignment-api',
      time: new Date().toISOString()
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 4000;

if (process.env.NODE_ENV !== 'test') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET must be configured with at least 32 characters');
    process.exit(1);
  }

  connectDB()
    .then(() => app.listen(port, '0.0.0.0', () => {
      console.log(`API listening on ${port}`);
    }))
    .catch(error => {
      console.error('PostgreSQL startup failed:', error.message);
      process.exit(1);
    });
}

export default app;
