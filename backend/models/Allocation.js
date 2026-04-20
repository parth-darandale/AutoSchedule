const mongoose = require('mongoose');

const allocationSchema = new mongoose.Schema({
  allocation_id: { type: String, required: true, unique: true },
  year: { type: String, enum: ['FY1', 'SY', 'TY', 'FY'], required: true },
  type: { 
    type: String, 
    enum: ['core_lecture', 'core_lab', 'elective_lecture', 'elective_lab', 'external'], 
    required: true 
  },
  subject_code: { type: String, required: true },
  division_id: { type: String }, // For core allocations
  divisions: [{ type: String }], // For elective/external
  teacher_id: { type: String }, // Main teacher
  teachers: [{ type: String }], // For elective/external
  batch_number: { type: Number },
  sessions_per_week: { type: Number, default: 1 },
  hours_per_session: { type: Number, default: 1 },
  rooms_required: { type: Number, default: 1 },
  
  // External allocation specific fields
  day_num: { type: Number },
  start_time: { type: String },
  blocks_all_year_divisions: { type: Boolean, default: false },
  blocked_divisions: [{ type: String }]
}, { timestamps: true });

module.exports = mongoose.model('Allocation', allocationSchema);
