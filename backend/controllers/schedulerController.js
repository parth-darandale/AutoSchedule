const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const Faculty = require('../models/Faculty');
const Room = require('../models/Room');
const Timeslot = require('../models/Timeslot');
const Allocation = require('../models/Allocation');
const Solution = require('../models/Solution');

exports.runScheduler = async (req, res) => {
  try {
    console.log('--- Starting Scheduler ---');
    
    // 1. Fetch data from DB
    const faculty = await Faculty.find();
    const rooms = await Room.find();
    const timeslots = await Timeslot.find().sort({ day_num: 1, slot_num: 1 });
    const allocations = await Allocation.find();

    // 2. Prepare data for solver.py
    // The solver.py expects faculty.json, rooms.json, timeslots.json, teacher_divisions_allocations.json, external_allocations.json
    
    const facultyJson = faculty.map(f => ({
      faculty_id: f.faculty_id,
      name: f.name,
      is_active: f.is_active,
      not_available_at: f.not_available_at
    }));

    const roomsJson = rooms.map(r => ({
      room_id: r.room_id,
      type: r.type,
      is_active: r.is_active,
      allowed_subjects: r.allowed_subjects
    }));

    const timeslotsJson = timeslots.map(t => ({
      day_num: t.day_num,
      slot_num: t.slot_num,
      start_time: t.start_time,
      end_time: t.end_time,
      usable_for_years: t.usable_for_years
    }));

    // Reconstruct teacher_divisions_allocations structure
    const teacherDivAllocations = {
      'FY1': { core_lecture_allocations: [], core_lab_allocations: [], elective_lecture_allocations: [], elective_lab_allocations: [] },
      'SY': { core_lecture_allocations: [], core_lab_allocations: [], elective_lecture_allocations: [], elective_lab_allocations: [] },
      'TY': { core_lecture_allocations: [], core_lab_allocations: [], elective_lecture_allocations: [], elective_lab_allocations: [] },
      'FY': { core_lecture_allocations: [], core_lab_allocations: [], elective_lecture_allocations: [], elective_lab_allocations: [] }
    };
    const externalAllocations = [];

    allocations.forEach(a => {
      if (a.type === 'external') {
        externalAllocations.push({
          allocation_id: a.allocation_id,
          subject_code: a.subject_code,
          year: a.year,
          teachers: a.teachers,
          is_lab: a.type === 'core_lab' || a.type === 'elective_lab', // simplified
          batch_number: a.batch_number,
          duration: a.hours_per_session,
          rooms_required: a.rooms_required,
          day_num: a.day_num,
          start_time: a.start_time,
          blocks_all_year_divisions: a.blocks_all_year_divisions,
          blocked_divisions: a.blocked_divisions
        });
      } else {
        const target = teacherDivAllocations[a.year][`${a.type}_allocations`];
        if (target) {
          target.push({
            allocation_id: a.allocation_id,
            subject_code: a.subject_code,
            division_id: a.division_id,
            teacher_id: a.teacher_id,
            batch_number: a.batch_number,
            sessions_per_week: a.sessions_per_week,
            hours_per_session: a.hours_per_session,
            rooms_required: a.rooms_required,
            divisions: a.divisions, // For electives
            blocks_regular_divisions: a.blocked_divisions // For elective labs
          });
        }
      }
    });

    // Write to temporary files for solver.py
    const dataPath = path.join(__dirname, '../solver_data');
    if (!fs.existsSync(dataPath)) fs.mkdirSync(dataPath);

    fs.writeFileSync(path.join(dataPath, 'faculty.json'), JSON.stringify(facultyJson, null, 2));
    fs.writeFileSync(path.join(dataPath, 'rooms.json'), JSON.stringify(roomsJson, null, 2));
    fs.writeFileSync(path.join(dataPath, 'timeslots.json'), JSON.stringify(timeslotsJson, null, 2));
    fs.writeFileSync(path.join(dataPath, 'teacher_divisions_allocations.json'), JSON.stringify(teacherDivAllocations, null, 2));
    fs.writeFileSync(path.join(dataPath, 'external_allocations.json'), JSON.stringify(externalAllocations, null, 2));

    // 3. Execute solver.py
    const solverPath = path.join(__dirname, '../solver.py');
    const pythonExecutable = 'C:\\Users\\ADMIN\\miniconda3\\envs\\research\\python.exe';
    
    const pythonProcess = spawn(pythonExecutable, [solverPath], { cwd: dataPath });

    let output = '';
    let errorOutput = '';

    pythonProcess.stdout.on('data', (data) => {
      output += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    pythonProcess.on('close', async (code) => {
      console.log(`Solver finished with code ${code}`);
      
      if (code === 0) {
        // Read solve_results.json
        const resultsPath = path.join(dataPath, 'solve_results.json');
        if (fs.existsSync(resultsPath)) {
          const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
          
          const newSolution = new Solution({
            version: `v_${Date.now()}`,
            status: 'SUCCESS',
            data: results,
            log: output,
            run_time: 0 // calculate if needed
          });
          await newSolution.save();
          return res.json({ message: 'Solver completed successfully', solution_id: newSolution._id });
        }
      }
      
      res.status(500).json({ message: 'Solver failed', error: errorOutput, code });
    });

  } catch (err) {
    console.error('API Error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.getLatestSolution = async (req, res) => {
  try {
    const solution = await Solution.findOne({ status: 'SUCCESS' }).sort({ createdAt: -1 });
    res.json(solution);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
