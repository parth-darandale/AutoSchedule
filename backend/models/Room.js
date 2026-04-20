const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  room_id: { type: String, required: true, unique: true },
  type: { type: String, enum: ['LAB', 'CLASSROOM'], required: true },
  is_active: { type: Boolean, default: true },
  allowed_subjects: [{ type: String }]
}, { timestamps: true });

module.exports = mongoose.model('Room', roomSchema);
