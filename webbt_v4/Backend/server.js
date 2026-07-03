/**
 * VNVD Backend — Entry point (scaffold)
 * Chạy: npm install && npm run dev
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'vnvd-backend', version: '0.1.0' });
});

// TODO: mount routes — auth, services, cart, orders, contact
// const authRoutes = require('./routes/authRoutes');
// app.use('/api/auth', authRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, () => {
  console.log(`VNVD Backend listening on http://localhost:${PORT}`);
});
