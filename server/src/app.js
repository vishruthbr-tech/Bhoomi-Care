const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const farmerRoutes = require('./routes/farmerRoutes');
const labRoutes = require('./routes/labRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const sampleRoutes = require('./routes/sampleRoutes');
const reportRoutes = require('./routes/reportRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const fertilizerRoutes = require('./routes/fertilizerRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const portalRoutes = require('./routes/portalRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/farmer', farmerRoutes);
app.use('/api/v1/lab', labRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/samples', sampleRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/recommendations', recommendationRoutes);
app.use('/api/v1/fertilizer', fertilizerRoutes);
app.use('/api/v1/chatbot', chatbotRoutes);
app.use('/api/v1', portalRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

module.exports = app;
