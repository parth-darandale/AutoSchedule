const mongoose = require('mongoose');

const timeslotSchema = new mongoose.Schema({
  day_num: { type: Number, required: true },
  slot_num: { type: Number, required: true },
  start_time: { type: String, required: true },
  end_time: { type: String, required: true },
  usable_for_years: [{ type: String, enum: ['FY1', 'SY', 'TY', 'FY'] }]
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

timeslotSchema.virtual('day').get(function() {
  const dayMap = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri' };
  return dayMap[this.day_num] || `Day${this.day_num}`;
});

timeslotSchema.virtual('timeslot_id').get(function() {
  return `D${this.day_num}_S${this.slot_num}`;
});

module.exports = mongoose.model('Timeslot', timeslotSchema);
