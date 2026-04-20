const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema({
  faculty_id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  is_active: { type: Boolean, default: true },
  not_available_at: [{ type: String }] // Timeslot IDs
}, { timestamps: true });

module.exports = mongoose.model('Faculty', facultySchema);
