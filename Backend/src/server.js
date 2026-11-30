import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import recurringRoutes from './routes/recurringRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { AVATAR_DIR, UPLOADS_DIR } from './middleware/upload.js';
import { notFound, errorHandler } from './middleware/error.js';
import { emailConfigured, smsConfigured } from './utils/sendCode.js';

for (const key of ['MONGO_URI', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`Missing ${key} in .env`);
    process.exit(1);
  }
}

fs.mkdirSync(AVATAR_DIR, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',') }));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/recurring', recurringRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 5000);

connectDB(process.env.MONGO_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`✔ MoneyMate API running on http://localhost:${PORT}`);
      console.log(`  Email codes: ${emailConfigured() ? 'Gmail SMTP' : 'not configured (codes printed here in dev)'}`);
      console.log(`  SMS codes:   ${smsConfigured() ? 'Twilio' : 'not configured (codes printed here in dev)'}`);
    });
  })
  .catch((err) => {
    console.error('✖ Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
