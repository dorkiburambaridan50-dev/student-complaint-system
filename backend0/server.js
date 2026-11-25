const express = require('express');
const cors = require('cors');
require('dotenv').config();

const apiRoutes = require('./src/routes/apiRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware: runs on incoming requests before reaching your routes
app.use(cors());         // Allows frontend pages (like GitHub Pages or local HTML) to call this API
app.use(express.json()); // Parses incoming JSON request bodies into req.body

// Health check route
app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'Student Complaint API is running' });
});

// Mount API routes under /api
app.use('/api', apiRoutes);

// Start listening for requests
app.listen(PORT, () => {
  console.log(` Server running on http://localhost:${PORT}`);
});