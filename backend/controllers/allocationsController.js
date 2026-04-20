const Allocation = require('../models/Allocation');

exports.getAllAllocations = async (req, res) => {
  try {
    const allocations = await Allocation.find().sort({ year: 1, subject_code: 1 });
    res.json(allocations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createAllocation = async (req, res) => {
  const allocation = new Allocation(req.body);
  try {
    const newAlloc = await allocation.save();
    res.status(201).json(newAlloc);
  } catch (err) {
    // If validation fails or dup key
    res.status(400).json({ message: err.message });
  }
};

exports.updateAllocation = async (req, res) => {
  try {
    const updatedAlloc = await Allocation.findOneAndUpdate(
      { allocation_id: req.params.id },
      req.body,
      { returnDocument: 'after', runValidators: true }
    );
    if (!updatedAlloc) return res.status(404).json({ message: 'Allocation not found' });
    res.json(updatedAlloc);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteAllocation = async (req, res) => {
  try {
    const result = await Allocation.findOneAndDelete({ allocation_id: req.params.id });
    if (!result) return res.status(404).json({ message: 'Allocation not found' });
    res.json({ message: 'Allocation deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
