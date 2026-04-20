const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const Faculty = require('./models/Faculty');
const Room = require('./models/Room');
const Timeslot = require('./models/Timeslot');
const Allocation = require('./models/Allocation');

require('dotenv').config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/timeweave';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Clear existing data
    await Faculty.deleteMany({});
    await Room.deleteMany({});
    await Timeslot.deleteMany({});
    await Allocation.deleteMany({});

    console.log('Cleared existing collections.');

    // Helper to deduplicate array of objects by a key
    const deduplicate = (arr, key) => {
      const seen = new Set();
      return arr.filter(item => {
        const val = item[key];
        if (seen.has(val)) return false;
        seen.add(val);
        return true;
      });
    };

    // Seed Faculty
    let facultyData = JSON.parse(fs.readFileSync(path.join(__dirname, 'faculty.json'), 'utf8'));
    facultyData = deduplicate(facultyData, 'faculty_id');
    await Faculty.insertMany(facultyData);
    console.log(`✅ Seeded ${facultyData.length} faculty members.`);

    // Seed Rooms
    let roomsData = JSON.parse(fs.readFileSync(path.join(__dirname, 'rooms.json'), 'utf8'));
    roomsData = deduplicate(roomsData, 'room_id');
    await Room.insertMany(roomsData);
    console.log(`✅ Seeded ${roomsData.length} rooms.`);

    // Seed Timeslots
    const timeslotsData = JSON.parse(fs.readFileSync(path.join(__dirname, 'timeslots.json'), 'utf8'));
    // Timeslots don't have a single unique ID field in the JSON but we can generate one if needed.
    // Assuming JSON is good as is for timeslots.
    await Timeslot.insertMany(timeslotsData);
    console.log(`✅ Seeded ${timeslotsData.length} timeslots.`);

    // Seed Allocations (Core & Elective)
    const allocationsData = JSON.parse(fs.readFileSync(path.join(__dirname, 'teacher_divisions_allocations.json'), 'utf8'));
    const flattenedAllocations = [];

    for (const year in allocationsData) {
      const yearGroup = allocationsData[year];
      
      const types = ['core_lecture', 'core_lab', 'elective_lecture', 'elective_lab'];
      types.forEach(type => {
        if (yearGroup[`${type}_allocations`]) {
          yearGroup[`${type}_allocations`].forEach(a => {
            flattenedAllocations.push({
              ...a,
              year,
              type
            });
          });
        }
      });
    }

    // Seed External Allocations
    if (fs.existsSync(path.join(__dirname, 'external_allocations.json'))) {
      const externalData = JSON.parse(fs.readFileSync(path.join(__dirname, 'external_allocations.json'), 'utf8'));
      externalData.forEach(a => {
        flattenedAllocations.push({
          ...a,
          type: 'external'
        });
      });
    }

    console.log(`Attempting to seed ${flattenedAllocations.length} total allocations...`);
    // Deduplicate allocations by allocation_id
    const finalAllocations = deduplicate(flattenedAllocations, 'allocation_id');
    
    try {
      await Allocation.insertMany(finalAllocations, { ordered: false });
      console.log(`✅ Seeded ${finalAllocations.length} allocations.`);
    } catch (allocErr) {
      if (allocErr.code === 11000) {
        console.warn('⚠️ Some duplicate allocations were skipped during insert.');
      } else {
        throw allocErr;
      }
    }

    console.log('✨ Seeding completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error during seeding process:');
    console.error(err.message || err);
    process.exit(1);
  }
}

seed();
