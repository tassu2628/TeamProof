const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config/config');
const connectDB = require('./config/db');

// Import Routes
const userRoutes = require('./routes/userRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const contributionRoutes = require('./routes/contributionRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Connect Database
connectDB();

// Serve Frontend Static Files (supports both /page.html and /page)
const frontendPath = path.join(__dirname, '../frontend');
app.use(express.static(frontendPath, { extensions: ['html'] }));

// API Routes
app.use('/api/auth', userRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/contributions', contributionRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    server: 'running',
    timestamp: new Date().toISOString()
  });
});

// 404 / Client fallback middleware (Express 5 compatible)
app.use((req, res) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(frontendPath, 'index.html'));
  }
  res.status(404).json({
    success: false,
    message: `API route '${req.originalUrl}' not found.`
  });
});

// Centralized error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Start Server
const PORT = config.PORT;

const server = app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(` TeamProof Server running on port ${PORT}`);
  console.log(` Frontend URL: http://localhost:${PORT}`);
  console.log(` API Base URL: http://localhost:${PORT}/api`);
  console.log(`=================================================`);
});

module.exports = { app, server };
