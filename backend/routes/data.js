const express = require('express');
const router = express.Router();
const Room = require('../models/Room');
const Timeslot = require('../models/Timeslot');
const Allocation = require('../models/Allocation');

router.get('/rooms', async (req, res) => {
  const data = await Room.find();
  res.json(data);
});

router.get('/timeslots', async (req, res) => {
  const data = await Timeslot.find().sort({ day_num: 1, slot_num: 1 });
  res.json(data);
});

router.get('/allocations', async (req, res) => {
  const data = await Allocation.find();
  res.json(data);
});

module.exports = router;
