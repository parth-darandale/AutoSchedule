const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// MongoDB Connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/timeweave';
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

// Routes
const facultyRoutes = require('./routes/faculty');
const roomRoutes = require('./routes/rooms');
const allocationsRoutes = require('./routes/allocations');
const schedulerRoutes = require('./routes/scheduler');
const dataRoutes = require('./routes/data');

app.use('/api/faculty', facultyRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/allocations', allocationsRoutes);
app.use('/api/scheduler', schedulerRoutes);
app.use('/api/data', dataRoutes);

app.get('/', (req, res) => {
  res.send('TimeWeave API is running...');
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
