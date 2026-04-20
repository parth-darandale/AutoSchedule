const mongoose = require('mongoose');

const solutionSchema = new mongoose.Schema({
  version: { type: String, required: true },
  status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'PENDING' },
  data: { type: mongoose.Schema.Types.Mixed },
  log: { type: String },
  run_time: { type: Number }, // in seconds
  created_at: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Solution', solutionSchema);
