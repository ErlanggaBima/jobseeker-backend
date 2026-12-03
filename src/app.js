const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const { sendError, sendSuccess } = require('./utils/apiResponse');
const errorHandler = require('./middlewares/errorHandler');

const authRoutes = require('./routes/auth.routes');
const adminUserRoutes = require('./routes/adminUser.routes');
const vacancyRoutes = require('./routes/vacancy.routes');
const applicationRoutes = require('./routes/application.routes');
const profileRoutes = require('./routes/profile.routes');
const dashboardRoutes = require('./routes/dashboard.routes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Only expose public company logos statically; CVs are served exclusively via protected endpoint
app.use('/uploads/logos', express.static(path.resolve(__dirname, '../uploads/logos')));

app.get('/api/v1/health', (_req, res) => {
  return sendSuccess(res, 200, 'CareerFlow API is running', { status: 'OK' });
});

app.use('/api/v1', authRoutes);
app.use('/api/v1', adminUserRoutes);
app.use('/api/v1', vacancyRoutes);
app.use('/api/v1', applicationRoutes);
app.use('/api/v1', profileRoutes);
app.use('/api/v1', dashboardRoutes);

app.use((_req, res) => {
  return sendError(res, 404, 'Endpoint tidak ditemukan', null);
});

app.use(errorHandler);

module.exports = app;
