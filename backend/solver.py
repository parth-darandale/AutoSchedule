#!/usr/bin/env python
# coding: utf-8

# In[1]:

# ============================================================================
# CELL 1: Imports & Data Structures (v5.1 Refined)
# ============================================================================
import sys, os, json, time, math
from typing import Dict, List, Any, Tuple, Optional, Set
import pandas as pd
from tabulate import tabulate
from ortools.sat.python import cp_model
from collections import defaultdict
from dataclasses import dataclass, field
from enum import Enum

class Year(Enum):
    FY1 = 'FY1'; SY = 'SY'; TY = 'TY'; FY = 'FY'

class SubjectType(Enum):
    LECTURE = 'LECTURE'; LAB = 'LAB'; TUTORIAL = 'TUTORIAL'; ELECTIVE = 'ELECTIVE'
    ELECTIVE_LAB = 'ELECTIVE_LAB'; HONORS = 'HONORS'; HONORS_LAB = 'HONORS_LAB'; MDM = 'MDM'

@dataclass(frozen=True)
class Timeslot:
    timeslot_id: str; day: str; start_time: str; end_time: str; usable_for_years: Set[Year]

@dataclass(frozen=True)
class FacultyInfo:
    faculty_id: str; name: str; is_active: bool; not_available_at: list[str]

@dataclass(frozen=True)
class Room:
    id: str; room_type: str; allowed_subjects: Set[str]

@dataclass
class AllocationInfo:
    a_idx: int = field(init=False)
    subject_code: str; year: Year; divisions: List[str]; teachers: List[str]; blocked_divisions: List[str]
    is_lab: bool; batch: Optional[int]; sessions_per_week: int; duration: int; rooms_required: int
    is_elective: bool = False
    division_teacher_map: Optional[Dict[str, str]] = None

    @property
    def is_mdm(self) -> bool: return 'MDM' in self.subject_code.upper()
    @property
    def is_oe(self) -> bool: return self.subject_code.upper().startswith('OE') or '-OE' in self.subject_code.upper()

    @property
    def key(self) -> tuple: return (self.year, self.subject_code, tuple(sorted(self.divisions)), self.batch, self.is_lab, self.is_elective)
    def requires_room(self) -> bool: return self.rooms_required > 0
    def allowed_room_types(self) -> set[str]:
        if not self.requires_room(): return set()
        return {'LAB'} if self.is_lab else {'LECTURE', 'CLASSROOM'}

DEFAULT_CONFIG = {'school_name': 'B.Tech Program', 'max_solver_time': 300, 'num_workers': 8, 'enable_logging': True}

def log_message(msg, level='INFO', enabled=True):
    if enabled: print(f'[{time.strftime("%Y-%m-%d %H:%M:%S")}] {level:6s} {msg}')

def load_json(fp): 
    with open(fp, 'r', encoding='utf-8') as f: return json.load(f)

# --- PATH DISCOVERY ---
DATA_FILES = ['faculty.json', 'rooms.json', 'teacher_divisions_allocations.json', 'timeslots.json']
found_paths = {}
for f in DATA_FILES:
    if os.path.exists(f): found_paths[f] = f
    else: found_paths[f] = os.path.join(os.getcwd(), f)

print('[OK] Cell 1: Refined Imports & Path Discovery loaded')


# In[2]:

class TimetableSolutionPrinter(cp_model.CpSolverSolutionCallback):
    def __init__(self, limit: int):
        cp_model.CpSolverSolutionCallback.__init__(self)
        self._solution_count = 0
        self._solution_limit = limit
        self._start_time = time.time()

    def on_solution_callback(self):
        current_time = time.time()
        print(f'Solution {self._solution_count} found in {current_time - self._start_time:.2f}s')
        self._solution_count += 1
        if self._solution_count >= self._solution_limit:
            print(f'Stopping search after {self._solution_limit} solutions.')
            self.StopSearch()

    def solution_count(self) -> int:
        return self._solution_count


print("[OK] Cell 2: TimetableSolutionPrinter loaded")


# In[3]:

class TimetableScheduler:
    def __init__(self, 
                 faculty_path: str = 'faculty.json',
                 timeslots_path: str = 'timeslots.json',
                 allocations_path: str = 'teacher_divisions_allocations.json',
                 rooms_path: str = 'rooms.json',
                 config: Optional[Dict] = None):
        
        self.config = {**DEFAULT_CONFIG, **(config or {})}
        
        log_message(f'Loading data files...', enabled=True)
        
        try:
            faculty_data = load_json(faculty_path)
            timeslots_data = load_json(timeslots_path)
            allocations_data = load_json(allocations_path)
            rooms_data = load_json(rooms_path)
        except SystemExit:
            raise
        
        self.faculty: Dict[str, FacultyInfo] = self._parse_faculty(faculty_data)
        self.timeslots: Dict[str, Timeslot] = self._parse_timeslots(timeslots_data)
        self.allocations: List[AllocationInfo] = self._parse_allocations(allocations_data)
        self.rooms: Dict[str, Room] = self._parse_rooms(rooms_data)

        for idx, alloc in enumerate(self.allocations):
            alloc.a_idx = idx
        self.allocations = tuple(self.allocations)
        
        self.model = cp_model.CpModel()
        self.solver = cp_model.CpSolver()
        
        log_message(
            f'Data loaded: {len(self.faculty)} faculty, ' 
            f'{len(self.allocations)} allocations, ' 
            f'{len(self.timeslots)} timeslots, ' 
            f'{len(self.rooms)} rooms',
            enabled=True
        )

    def _parse_faculty(self, data: List[Dict]) -> Dict[str, FacultyInfo]:
        faculty_dict: Dict[str, FacultyInfo] = {}
        for item in data:
            fid = item.get('faculty_id') or item.get('facultyid') or item.get('id')
            if not fid: continue
            name = item.get('name') or item.get('Name') or ''
            is_active = item.get('is_active', item.get('isactive', True))
            not_available = item.get('not_available_at') or item.get('notavailableat') or []
            faculty_dict[str(fid)] = FacultyInfo(str(fid), str(name), bool(is_active), list(not_available))
        return faculty_dict

    def _parse_timeslots(self, data: List[Dict]) -> Dict[str, Timeslot]:
        timeslots: Dict[str, Timeslot] = {}
        day_map = {1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri'}
        year_map = {'FY1': Year.FY1, 'SY': Year.SY, 'TY': Year.TY, 'FY': Year.FY}
        for item in data:
            try:
                day_num = item.get('day_num')
                slot_num = item.get('slot_num')
                if day_num is None or slot_num is None: continue
                timeslot_id = f'D{day_num}_S{slot_num}'
                day = day_map.get(day_num, f'Day{day_num}')
                start_time = item.get('start_time')
                end_time = item.get('end_time')
                usable_years = {year_map[y] for y in item.get('usable_for_years', []) if y in year_map}
                timeslots[timeslot_id] = Timeslot(timeslot_id, day, start_time, end_time, usable_years)
            except Exception: continue
        return timeslots

    def _parse_rooms(self, data: List[Dict]) -> Dict[str, Room]:
        rooms_dict = {}
        for item in data:
            rid = item.get('room_id') or item.get('roomid') or item.get('id')
            if not rid: continue
            rtype = item.get('type') or item.get('room_type') or 'CLASSROOM'
            rooms_dict[rid] = Room(rid, rtype, set(item.get('allowed_subjects', [])))
        return rooms_dict


# In[4]:

def _parse_allocations(self, data: Dict) -> List[AllocationInfo]:
    """Parse allocations (v7.16.2)"""
    allocations = []
    year_mapping = {'FY1': Year.FY1, 'SY': Year.SY, 'TY': Year.TY, 'FY': Year.FY}
    for year_key, year_enum in year_mapping.items():
        if year_key not in data: continue
        year_data = data[year_key]
        q = lambda d: f'{year_key}-{d}' if d != 'ALL' and d is not None else d
        for item in year_data.get('core_lecture_allocations', []):
            fid = item.get('teacher_id'); code = item.get('subject_code'); raw_div = item.get('division_id')
            if not all((fid, code, raw_div)): continue
            allocations.append(AllocationInfo(subject_code=code, year=year_enum, divisions=[q(raw_div)], teachers=[fid], sessions_per_week=int(item.get('sessions_per_week', 1)), duration=int(item.get('hours_per_session', 1)), rooms_required=int(item.get('rooms_required', 1)), blocked_divisions=[q(raw_div)], batch=None, is_lab=False))
        for item in year_data.get('core_lab_allocations', []):
            fid = item.get('teacher_id'); code = item.get('subject_code'); raw_div = item.get('division_id')
            if not all((fid, code, raw_div)): continue
            allocations.append(AllocationInfo(subject_code=code, year=year_enum, divisions=[q(raw_div)], teachers=[fid], sessions_per_week=int(item.get('sessions_per_week', 1)), duration=int(item.get('hours_per_session', 2)), rooms_required=int(item.get('rooms_required', 1)), blocked_divisions=[q(raw_div)], batch=item.get('batch_number'), is_lab=True))
        for item in year_data.get('elective_lecture_allocations', []):
            code = item.get('subject_code')
            if not code: continue
            divs = []; tids = []
            for d in item.get('divisions', []):
                rd = d.get('division_id'); fid = d.get('teacher_id')
                if rd and fid: divs.append(q(rd)); tids.append(fid)
            if divs: allocations.append(AllocationInfo(subject_code=code, year=year_enum, divisions=divs, teachers=tids, blocked_divisions=['ALL'], sessions_per_week=int(item.get('sessions_per_week', 1)), duration=int(item.get('hours_per_session', 1)), rooms_required=int(item.get('rooms_required', 0)), batch=None, is_lab=False, is_elective=True))
        for item in year_data.get('elective_lab_allocations', []):
            fid = item.get('teacher_id'); code = item.get('subject_code'); raw_div = item.get('division_id')
            if not all((fid, code, raw_div)): continue
            blocked = [q(d) for d in item.get('blocks_regular_divisions', [])]
            if q(raw_div) not in blocked: blocked.append(q(raw_div))
            allocations.append(AllocationInfo(subject_code=code, year=year_enum, divisions=[q(raw_div)], teachers=[fid], blocked_divisions=blocked, sessions_per_week=int(item.get('sessions_per_week', 1)), duration=int(item.get('hours_per_session', 2)), rooms_required=int(item.get('rooms_required', 1)), batch=item.get('batch_number'), is_lab=True, is_elective=True))
    return allocations
TimetableScheduler._parse_allocations = _parse_allocations


# In[5]:

def load_external_allocations(self, ext_path='external_allocations.json'):
    if not os.path.exists(ext_path): return
    log_message(f'Loading external allocations from {ext_path}...', enabled=True)
    with open(ext_path, 'r', encoding='utf-8') as f: data = json.load(f)
    added = 0
    for entry in data:
        year_str = entry.get('year')
        try: year = Year(year_str)
        except ValueError: continue
        
        subj_code = entry['subject_code']
        is_mdm = 'MDM' in subj_code.upper()
        standard_divs = list(self.divisions_by_year.get(year, []))
        
        alloc = AllocationInfo(
            subject_code      = subj_code,
            year              = year,
            divisions         = standard_divs,
            teachers          = entry.get('teachers', []),
            blocked_divisions = standard_divs if entry.get('blocks_all_year_divisions', False) else entry.get('blocked_divisions', standard_divs),
            is_lab            = entry.get('is_lab', False),
            batch             = entry.get('batch_number'), # Will be None if not provided
            sessions_per_week = 1,
            duration          = entry.get('duration', 1),
            rooms_required    = entry.get('rooms_required', 0),
            is_elective       = entry.get('is_elective', False)
        )
        alloc._ext_day = entry.get('day_num')
        alloc._ext_start = entry.get('start_time')
        alloc._ext_id = entry['allocation_id']
        alloc._is_mdm = is_mdm
        
        self.allocations = list(self.allocations)
        alloc.a_idx = len(self.allocations)
        
        # POPULATE EFFECTIVE BLOCKED DIVISIONS FOR EXTERNAL
        if alloc.is_lab:
            self.effective_blocked_divisions[alloc.a_idx] = set(alloc.divisions) | set(alloc.blocked_divisions)
        else:
            if "ALL" in alloc.blocked_divisions:
                self.effective_blocked_divisions[alloc.a_idx] = set(self.divisions_by_year[alloc.year])
            else:
                self.effective_blocked_divisions[alloc.a_idx] = set(alloc.blocked_divisions)

        self.allocations.append(alloc)
        self.allocations = tuple(self.allocations)
        added += 1
    log_message(f'Added {added} external allocations.', enabled=True)
TimetableScheduler.load_external_allocations = load_external_allocations


# In[6]:

def add_external_timeslot_pins(self):
    log_message('Pinning external allocations to fixed timeslots...', enabled=True)
    day_map = {1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri'}
    pinned_count = 0
    for a in self.allocations:
        ext_id = getattr(a, '_ext_id', None)
        day_num = getattr(a, '_ext_day', None)
        start_time = getattr(a, '_ext_start', None)
        if ext_id and day_num is not None and start_time:
            target_idx = -1
            for i, ts in enumerate(self.timeslot_list):
                if ts.day == day_map.get(day_num) and ts.start_time == start_time:
                    target_idx = i
                    break
            if target_idx != -1:
                v = self.allocation_start_vars.get((a.a_idx, target_idx))
                if v is not None: self.model.Add(v == 1); pinned_count += 1
    log_message(f'Pinned {pinned_count} external allocations.', enabled=True)
TimetableScheduler.add_external_timeslot_pins = add_external_timeslot_pins


# In[7]:


def add_division_cross_type_constraint(self):
    from collections import defaultdict
    log_message('Adding Strict Division-Batch Exclusivity constraints...', enabled=self.config['enable_logging'])
    for ts_idx in range(len(self.timeslot_list)):
        # Key: (division, batch_num), Value: list of vars
        div_vars = defaultdict(list)
        
        core_labs = defaultdict(list)
        elec_labs = defaultdict(list)

        for a in self.allocations:
            v = self.active_vars.get((a.a_idx, ts_idx))
            if v is None: continue
            
            # If batch is None (lectures & year-wide external labs), block all batches (1, 2, 3, 4)
            batches = [a.batch] if a.batch is not None else [1, 2, 3, 4]
            
            for d in self.effective_blocked_divisions.get(a.a_idx, []):
                for b in batches:
                    div_vars[(d, b)].append(v)
                
                # Only explicitly cross-block labs that have distinct batches
                if a.is_lab and a.batch is not None:
                    if a.is_elective:
                        elec_labs[d].append(v)
                    elif getattr(a, '_ext_id', None) is None:
                        core_labs[d].append(v)
        
        # 1. Bucket Exclusivity: Prevents >1 allocation per batch bucket
        for (div, b), vars_ in div_vars.items():
            if len(vars_) > 1:
                self.model.AddAtMostOne(vars_)
                
        # 2. Cross-Type Exclusivity: Prevents Core Labs overlapping with Elective Labs
        # (Since their batch structures do not map 1:1)
        all_divs = set(core_labs.keys()) | set(elec_labs.keys())
        for d in all_divs:
            c_vars = core_labs[d]
            e_vars = elec_labs[d]
            for c in c_vars:
                if e_vars:
                    self.model.Add(sum(e_vars) == 0).OnlyEnforceIf(c)

def apply_student_constraints(self):
    self.add_division_cross_type_constraint()

TimetableScheduler.add_division_cross_type_constraint = add_division_cross_type_constraint
TimetableScheduler.apply_student_constraints = apply_student_constraints



# In[8]:

def setup_data(self):
    log_message("Setting up solver data structures...", enabled=True)

    self.divisions_by_year: Dict[Year, Set[str]] = {year: set() for year in Year}

    for alloc in self.allocations:
        for div in alloc.divisions:
            self.divisions_by_year[alloc.year].add(div)

    # Flatten divisions in year order (if needed for output)
    self.all_divisions: List[str] = []
    for year in (Year.FY1, Year.SY, Year.TY, Year.FY):
        self.all_divisions.extend(sorted(self.divisions_by_year.get(year, [])))

    # Allocation groups (semantic, keep objects)
    self.allocations_by_year: Dict[Year, List[AllocationInfo]] = {year: [] for year in Year}
    for alloc in self.allocations:
        self.allocations_by_year[alloc.year].append(alloc)

    # Convenience splits (FIXED)
    self.lab_allocations = [
        a for a in self.allocations
        if a.requires_room() and a.is_lab
    ]

    self.lecture_allocations = [
        a for a in self.allocations
        if a.requires_room() and not a.is_lab
    ]

    self.roomless_allocations = [
        a for a in self.allocations
        if not a.requires_room()
    ]

    DAY_ORDER = {"Mon": 0, "Tue": 1, "Wed": 2, "Thu": 3, "Fri": 4}

    self.timeslot_list = sorted(
        self.timeslots.values(),
        key=lambda ts: (DAY_ORDER[ts.day], int(ts.start_time.split(':')[0]), int(ts.start_time.split(':')[1]))
    )

    self.timeslot_index = {
        ts.timeslot_id: i
        for i, ts in enumerate(self.timeslot_list)
    }

    self.all_timeslots = [ts.timeslot_id for ts in self.timeslot_list]

    # [LOCKED] Solver-ready blocked divisions (a_idx-keyed, DO NOT mutate alloc)
    self.effective_blocked_divisions: Dict[int, Set[str]] = {}
    
    for alloc in self.allocations:
        a = alloc.a_idx
    
        # LABS: identify attending students and block overlapping lectures
        if alloc.is_lab:
            # Union of specific lab division (e.g., 'BI-A') and blocked regular divisions (e.g., 'A')
            self.effective_blocked_divisions[a] = set(alloc.divisions) | set(alloc.blocked_divisions)
            continue
    
        # LECTURES / COMMON BLOCKS
        if "ALL" in alloc.blocked_divisions:
            self.effective_blocked_divisions[a] = set(
                self.divisions_by_year[alloc.year]
            )
        else:
            self.effective_blocked_divisions[a] = set(alloc.blocked_divisions)


    # Optional debug
    log_message(
        f"Timeslot timeline built: {len(self.timeslot_list)} slots",
        enabled=self.config['enable_logging']
    )

    log_message(
        f"Setup complete (pre-solver): "
        f"{len(self.all_divisions)} divisions, "
        f"{len(self.allocations)} allocations "
        f"({len(self.lecture_allocations)} lectures, "
        f"{len(self.lab_allocations)} labs, "
        f"{len(self.roomless_allocations)} roomless)",
        enabled=self.config["enable_logging"]
    )

TimetableScheduler.setup_data = setup_data


# In[9]:

def sanity_check_data(self):
    print("\n" + "=" * 100)
    print("SANITY CHECK -- UNPACKED DATA (SOURCE OF TRUTH)")
    print("=" * 100)

    # ---------------- ALLOCATIONS ----------------
    print("\n[ALLOCATIONS]")
    print(f"Total allocations: {len(self.allocations)}")

    for i, a in enumerate(self.allocations):
        effective_blocked = self.effective_blocked_divisions.get(a.a_idx, set())

        print(
            f"{i+1:03d}. "
            f"a_idx={a.a_idx} | "
            f"Year={a.year.value} | "
            f"Subject={a.subject_code} | "
            f"Divisions={a.divisions} | "
            f"Teachers={a.teachers} | "
            f"Lab={a.is_lab} | "
            f"Batch={a.batch} | "
            f"Sessions/Week={a.sessions_per_week} | "
            f"Duration={a.duration} | "
            f"Rooms={a.rooms_required} | "
            f"Blocked(Semantic)={a.blocked_divisions} | "
            f"Blocked(Effective)={sorted(effective_blocked)}"
        )

    # ---------------- YEARS & DIVISIONS ----------------
    print("\n[DIVISIONS BY YEAR]")
    for year, divs in self.divisions_by_year.items():
        print(f"{year.value}: {sorted(divs)}")

    # ---------------- ELECTIVES ----------------
    print("\n[ELECTIVE ALLOCATIONS (multi-division)]")
    electives = [a for a in self.allocations if len(a.divisions) > 1]
    if not electives:
        print("None")
    else:
        for a in electives:
            print(
                f"{a.year.value} | {a.subject_code} | "
                f"Divisions={a.divisions} | Rooms={a.rooms_required}"
            )

    # ---------------- LABS ----------------
    print("\n[LAB ALLOCATIONS]")
    labs = [a for a in self.allocations if a.is_lab]
    if not labs:
        print("None")
    else:
        for a in labs:
            print(
                f"{a.year.value} | {a.subject_code} | "
                f"Division={a.divisions} | Batch={a.batch} | "
                f"Blocked(Effective)={sorted(self.effective_blocked_divisions[a.a_idx])}"
            )

    # ---------------- BLOCKING VALIDATION ----------------
    print("\n[BLOCKED DIVISION VALIDATION]")
    errors = False

    for a in self.allocations:
        effective_blocked = self.effective_blocked_divisions.get(a.a_idx, set())
        for d in a.divisions:
            if d not in effective_blocked:
                print(
                    f"[ERR] ERROR: {a.subject_code} ({a.year.value}) "
                    f"division '{d}' not in EFFECTIVE blocked_divisions"
                )
                errors = True

    if not errors:
        print("[OK] All allocations correctly block their own divisions (effective)")

    # ---------------- ROOMS ----------------
    print("\n[ROOMS]")
    print(f"Total rooms: {len(self.rooms)}")
    for r in self.rooms.values():
        print(
            f"Room={r.id} | Type={r.room_type} | "
            f"AllowedSubjects={'ALL' if not r.allowed_subjects else sorted(r.allowed_subjects)}"
        )

    # ---------------- TIMESLOTS ----------------
    print("\n[TIMESLOTS]")
    print(f"Total timeslots: {len(self.timeslots)}")
    for ts in self.timeslots.values():
        print(
            f"{ts.timeslot_id} | {ts.day} | "
            f"{ts.start_time}-{ts.end_time} | "
            f"UsableYears={[y.value for y in ts.usable_for_years]}"
        )

    print("\n" + "=" * 100)
    print("SANITY CHECK COMPLETE -- IF THIS LOOKS RIGHT, SOLVER WILL TOO")
    print("=" * 100 + "\n")

TimetableScheduler.sanity_check_data = sanity_check_data
   


# In[10]:

def define_decision_variables(self):
    """\n    Decision variables:\n    allocation_start_vars[(a_idx, ts_idx)] = 1\n    -> allocation with index `a_idx` STARTS at timeslot index `ts_idx`\n    """
    log_message("Defining decision variables...", enabled=True)

    self.allocation_start_vars = {}  # (a_idx, ts_idx) -> BoolVar

    for alloc in self.allocations:
        a_idx = alloc.a_idx

        for ts in self.timeslot_list:
            # [ERR] Early pruning: year not allowed in this timeslot
            if alloc.year not in ts.usable_for_years:
                continue

            ts_id = ts.timeslot_id
            ts_idx = self.timeslot_index[ts_id]

            # [ERR] Early pruning: duration overflows timetable
            if ts_idx + alloc.duration > len(self.timeslot_list):
                continue

            var_name = (
                f"x_a{a_idx}_"
                f"{alloc.year.value}_"
                f"{alloc.subject_code}_"
                f"{ts_id}"
            )

            self.allocation_start_vars[(a_idx, ts_idx)] = (
                self.model.NewBoolVar(var_name)
            )

    log_message(
        f"Created {len(self.allocation_start_vars)} allocation-start decision variables",
        enabled=True
    )
TimetableScheduler.define_decision_variables = define_decision_variables


# In[11]:

def add_frequency_constraint(self):
    """\n    Each allocation must be scheduled exactly sessions_per_week times.\n    """
    log_message(
        "Adding frequency constraints...",
        enabled=self.config['enable_logging']
    )



    constraint_count = 0

    for alloc in self.allocations:
        a_idx = alloc.a_idx

        # Collect all start variables for this allocation
        vars_for_alloc = [
            self.allocation_start_vars[(a_idx, ts_idx)]
            for ts_idx in range(len(self.timeslot_list))
            if (a_idx, ts_idx) in self.allocation_start_vars
        ]

        if not vars_for_alloc:
            raise ValueError(
                f"No decision variables found for allocation a_idx={a_idx}, "
                f"subject={alloc.subject_code}, year={alloc.year.value}"
            )

        # Enforce exact frequency
        self.model.Add(sum(vars_for_alloc) == alloc.sessions_per_week)
        constraint_count += 1

    log_message(
        f"Added {constraint_count} frequency constraints",
        enabled=self.config['enable_logging']
    )

TimetableScheduler.add_frequency_constraint = add_frequency_constraint


# In[12]:

def add_teacher_conflict_constraint(self):
    log_message("Adding robust teacher conflict constraints...", enabled=True)
    constraint_count = 0
    T = len(self.timeslot_list)
    teacher_to_allocs = defaultdict(list)
    for a in self.allocations:
        for t_id in a.teachers:
            teacher_to_allocs[t_id].append(a.a_idx)
    for t_id, a_indices in teacher_to_allocs.items():
        if len(a_indices) <= 1: continue
        for t in range(T):
            vars_at_ts = [self.active_vars[(ai, t)] for ai in a_indices if (ai, t) in self.active_vars]
            if len(vars_at_ts) > 1:
                self.model.AddAtMostOne(vars_at_ts)
                constraint_count += 1
    log_message(f"Added {constraint_count} teacher conflict constraints", enabled=True)

TimetableScheduler.add_teacher_conflict_constraint = add_teacher_conflict_constraint


# In[13]:

def add_year_timeslot_constraint(self):
    log_message('Adding year-timeslot constraints (v7)...', enabled=True)
    T = len(self.timeslot_list)
    # Build set of (year_str, ts_idx) pairs that are NOT usable for that year
    forbidden = set()
    for ts_idx, ts in enumerate(self.timeslot_list):
        allowed = {y.value for y in ts.usable_for_years}
        for yr in {y.value for y in Year} - allowed:
            forbidden.add((yr, ts_idx))
    active_blocked = 0
    for alloc in self.allocations:
        yr = alloc.year.value
        a  = alloc.a_idx
        for t in range(T):
            # Block active_var for forbidden slots (covers both start and continuation slots).
            # Multi-hour start positions crossing forbidden slots are already excluded by
            # build_valid_start_positions (v6.2) + add_duration_start_pruning_constraint.
            if (yr, t) in forbidden:
                av = self.active_vars.get((a, t))
                if av is not None:
                    self.model.Add(av == 0)
                    active_blocked += 1
    log_message(f'Year-timeslot v7: blocked {active_blocked} active_vars', enabled=True)

TimetableScheduler.add_year_timeslot_constraint = add_year_timeslot_constraint


# In[14]:

def preprocess_room_capacities(self):
    """\n    Build timeslot x room_type capacity map.\n    Maps physical types (CLASSROOM, LAB) to symbolic pools (LECTURE, LAB).\n    """
    log_message("Preprocessing room capacities (Cleaned)...", enabled=True)
    self.room_capacity = {}
    for ts_id in self.all_timeslots:
        for room in self.rooms.values():
            # Map CLASSROOM -> LECTURE pool
            rtype = 'LECTURE' if room.room_type == 'CLASSROOM' else room.room_type
            key = (ts_id, rtype)
            self.room_capacity[key] = self.room_capacity.get(key, 0) + 1
    
    log_message(f"Room capacity map built with {len(self.room_capacity)} entries", enabled=True)

TimetableScheduler.preprocess_room_capacities = preprocess_room_capacities


# In[15]:

def add_room_capacity_constraint(self):
    log_message("Adding room-pool capacity constraints...", enabled=self.config['enable_logging'])
    
    # Identify Room Pools
    pool_general = [] # Pool A
    pool_oe = []      # Pool B (MDM, OE)
    pool_elec = []    # Pool C (MDM, Elective)
    lab_pool_ids = []
    
    for r in self.rooms.values():
        if r.room_type == 'LAB':
            lab_pool_ids.append(r.id)
            continue
        
        allowed = [s.upper() for s in r.allowed_subjects]
        if not allowed:
            pool_general.append(r.id)
        elif 'OE' in allowed:
            pool_oe.append(r.id)
        elif 'ELECTIVE' in allowed:
            pool_elec.append(r.id)

    constraint_count = 0
    for ts in self.timeslot_list:
        ts_id = ts.timeslot_id
        ts_index = self.timeslot_index[ts_id]

        # --- LAB CONSTRAINT ---
        lab_allocs = [ (a, self.active_vars[ (a.a_idx, ts_index) ]) 
                       for a in self.allocations if a.requires_room() and a.is_lab and (a.a_idx, ts_index) in self.active_vars ]
        if lab_allocs:
            self.model.Add(sum(a.rooms_required * v for a,v in lab_allocs) <= len(lab_pool_ids))
            constraint_count += 1

        # --- TIERED LECTURE CONSTRAINTS ---
        lec_allocs = [ a for a in self.allocations if a.requires_room() and not a.is_lab and (a.a_idx, ts_index) in self.active_vars ]
        if lec_allocs:
            # Subsets
            core_vars = [ self.active_vars[(a.a_idx, ts_index)] for a in lec_allocs if not (a.is_mdm or a.is_oe or a.is_elective) ]
            oe_vars   = [ self.active_vars[(a.a_idx, ts_index)] for a in lec_allocs if a.is_oe ]
            el_vars   = [ self.active_vars[(a.a_idx, ts_index)] for a in lec_allocs if a.is_elective and not a.is_oe ]
            mdm_vars  = [ self.active_vars[(a.a_idx, ts_index)] for a in lec_allocs if a.is_mdm ]

            # 1. Core must fit in General Pool
            if core_vars:
                self.model.Add(sum(core_vars) <= len(pool_general))
            
            # 2. Core + OE must fit in General + Pool B
            if core_vars or oe_vars:
                self.model.Add(sum(core_vars) + sum(oe_vars) <= len(pool_general) + len(pool_oe))
            
            # 3. Core + Elective must fit in General + Pool C
            if core_vars or el_vars:
                self.model.Add(sum(core_vars) + sum(el_vars) <= len(pool_general) + len(pool_elec))
            
            # 4. Total must fit in all rooms (A+B+C)
            all_lec_vars = [ self.active_vars[(a.a_idx, ts_index)] for a in lec_allocs ]
            self.model.Add(sum(all_lec_vars) <= len(pool_general) + len(pool_oe) + len(pool_elec))
            
            constraint_count += 4

    log_message(f"Added {constraint_count} pooled room constraints", enabled=True)

TimetableScheduler.add_room_capacity_constraint = add_room_capacity_constraint


# In[16]:

def add_duration_start_pruning_constraint(self):
    log_message(
        "Adding duration start-pruning constraints...",
        enabled=self.config['enable_logging']
    )

    blocked = 0

    for alloc in self.allocations:
        a = alloc.a_idx
        valid = self.valid_start_ts[a]

        for ts_idx in range(len(self.timeslot_list)):
            if ts_idx not in valid:
                var = self.allocation_start_vars.get((a, ts_idx))
                if var is not None:
                    self.model.Add(var == 0)
                    blocked += 1

    log_message(
        f"Blocked {blocked} invalid start positions (duration pruning)",
        enabled=self.config['enable_logging']
    )

TimetableScheduler.add_duration_start_pruning_constraint = (
    add_duration_start_pruning_constraint
)



# In[17]:

def define_active_variables(self):
    log_message("Defining active (duration-chained) variables...", enabled=True)
    self.active_vars = {}
    T = len(self.timeslot_list)
    for alloc in self.allocations:
        a = alloc.a_idx
        for t in range(T):
            self.active_vars[(a, t)] = self.model.NewBoolVar(f"active_a{a}_t{t}")
    for alloc in self.allocations:
        a = alloc.a_idx
        d = alloc.duration
        start_indices = [s for (aa, s) in self.allocation_start_vars.keys() if aa == a]
        for s in start_indices:
            start_var = self.allocation_start_vars[(a, s)]
            for i in range(d):
                if s + i < T:
                    self.model.Add(self.active_vars[(a, s + i)] == 1).OnlyEnforceIf(start_var)
        for t in range(T):
            covering_starts = [self.allocation_start_vars[(a, s)] for s in range(max(0, t - d + 1), t + 1) if (a, s) in self.allocation_start_vars]
            if covering_starts:
                self.model.AddBoolOr(covering_starts).OnlyEnforceIf(self.active_vars[(a, t)])
            else:
                self.model.Add(self.active_vars[(a, t)] == 0)

TimetableScheduler.define_active_variables = define_active_variables


# In[18]:

# Subsumed by core_lab and cross_type constraints


# In[19]:

def add_teacher_unavailability_constraint(self):
    log_message(
        "Adding teacher unavailability constraints...",
        enabled=self.config['enable_logging']
    )

    constraint_count = 0

    for teacher_id, teacher in self.faculty.items():
        if not teacher.not_available_at:
            continue

        for ts_id in teacher.not_available_at:
            if ts_id not in self.timeslot_index:
                continue

            ts_idx = self.timeslot_index[ts_id]

            for alloc in self.allocations:
                if teacher_id not in alloc.teachers:
                    continue

                var = self.active_vars.get((alloc.a_idx, ts_idx))
                if var is not None:
                    self.model.Add(var == 0)
                    constraint_count += 1

    log_message(
        f"Added {constraint_count} teacher unavailability constraints",
        enabled=self.config['enable_logging']
    )

TimetableScheduler.add_teacher_unavailability_constraint = (
    add_teacher_unavailability_constraint
)


# In[20]:

def assert_no_teacher_overlap(self):
    for teacher_id in self.faculty:
        for ts_idx, ts in enumerate(self.timeslot_list):
            active = []
            for alloc in self.allocations:
                if teacher_id in alloc.teachers:
                    var = self.active_vars.get((alloc.a_idx, ts_idx))
                    if var is not None and self.solver.Value(var) == 1:
                        active.append(alloc.subject_code)
            if len(active) > 1:
                raise AssertionError(
                    f"Teacher {teacher_id} overlap at {ts.timeslot_id}: {active}"
                )

TimetableScheduler.assert_no_teacher_overlap = assert_no_teacher_overlap


# In[21]:

def add_no_self_overlap_constraint(self):
    """\n    Prevent multiple starts of the SAME allocation\n    from overlapping within its duration window.\n    """
    log_message("Adding self-overlap prevention constraints...", enabled=True)

    constraint_count = 0

    for alloc in self.allocations:
        a = alloc.a_idx
        d = alloc.duration

        # Collect valid start indices
        starts = sorted(
            s for (aa, s) in self.allocation_start_vars.keys() if aa == a
        )

        for i in range(len(starts)):
            s1 = starts[i]

            for j in range(i + 1, len(starts)):
                s2 = starts[j]

                # If two starts are closer than duration ? forbid both
                if s2 - s1 < d:
                    self.model.Add(
                        self.allocation_start_vars[(a, s1)] +
                        self.allocation_start_vars[(a, s2)]
                        <= 1
                    )
                    constraint_count += 1
                else:
                    break  # sorted ? safe to stop

    log_message(
        f"Added {constraint_count} self-overlap constraints",
        enabled=True
    )

TimetableScheduler.add_no_self_overlap_constraint = add_no_self_overlap_constraint


# In[22]:

def run_student_load_audit(self):
    from collections import defaultdict
    print('\n' + '='*50)
    print('STUDENT LOAD AUDIT (WEEKLY HOURS - v7.16)')
    print('='*50)
    div_subject_hours = defaultdict(lambda: defaultdict(int))
    for a in self.allocations:
        duration = a.duration * a.sessions_per_week
        blocks = set(a.blocked_divisions if a.blocked_divisions else a.divisions)
        if 'ALL' in blocks: blocks = set(self.divisions_by_year[a.year])
        for d in blocks:
            if a.is_lab:
                div_subject_hours[str(d)][a.subject_code] = max(div_subject_hours[str(d)][a.subject_code], duration)
            else:
                div_subject_hours[str(d)][a.subject_code] += duration
    for div_id in sorted(div_subject_hours.keys()):
        total = sum(div_subject_hours[div_id].values())
        status = '[OK]' if total <= 37 else '[!!!! POTENTIAL OVERLOAD !!!!]'
        print(f'Division {div_id:15s} : {total:3d} hours/week  {status}')
    print('-'*50)
    print('Maximum allowed: ~35-40 hours/week')
    print('='*50 + '\n')
TimetableScheduler.run_student_load_audit = run_student_load_audit


# In[23]:

def print_solution(self):
    print("\n" + "="*100)
    print("TIMETABLE SOLUTION (GANTT VIEW)")
    print("="*100)
    
    DAY_ORDER = {'Mon': 0, 'Tue': 1, 'Wed': 2, 'Thu': 3, 'Fri': 4}
    
    # Collect all starts
    starts = []
    for a in self.allocations:
        for t_idx, ts in enumerate(self.timeslot_list):
            v = self.allocation_start_vars.get((a.a_idx, t_idx))
            if v is not None and self.solver.Value(v) == 1:
                starts.append((ts, a))
                
    # Sort by day and time
    starts.sort(key=lambda x: (DAY_ORDER.get(x[0].day, 9), x[0].start_time))
    
    # Print table
    data = []
    for ts, a in starts:
        data.append([
            ts.day,
            f"{ts.start_time} - {ts.end_time}",
            a.subject_code,
            ", ".join(a.divisions),
            ", ".join(a.teachers),
            f"B{a.batch}" if a.batch is not None else "-",
            "Lab" if a.is_lab else "Lec"
        ])
    
    headers = ["Day", "Time", "Subject", "Divisions", "Teachers", "Batch", "Type"]
    print(tabulate(data, headers=headers, tablefmt="grid"))
    print("="*100 + "\n")

TimetableScheduler.print_solution = print_solution


# In[24]:

def build_valid_start_positions(self):
    log_message('Building valid start positions with year-wise slot checks (v6.3)...', enabled=True)
    self.valid_start_ts = {}
    ts_list = self.timeslot_list
    n = len(ts_list)
    for alloc in self.allocations:
        a = alloc.a_idx
        d = alloc.duration
        valid = set()
        for i in range(n - d + 1):
            day = ts_list[i].day
            ok = True
            for k in range(d):
                # 1. Day contiguity
                if ts_list[i+k].day != day: 
                    ok = False; break
                # 2. Year-level slot availability
                # Note: both year and usable_for_years items are expected to be Year enums
                if alloc.year not in ts_list[i+k].usable_for_years: 
                    ok = False; break
            if ok: valid.add(i)
        self.valid_start_ts[a] = valid

TimetableScheduler.build_valid_start_positions = build_valid_start_positions

def add_soft_constraints(self):
    log_message("Adding soft constraints (minimize student gaps)...", enabled=self.config.get('enable_logging', True))
    
    days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    ts_by_day = {day: [] for day in days}
    for i, ts in enumerate(self.timeslot_list):
        ts_by_day[ts.day].append(i)
        
    all_gaps = []
    
    for div in self.all_divisions:
        for batch in [1, 2, 3, 4]:
            allocs = []
            for a in self.allocations:
                if div in self.effective_blocked_divisions.get(a.a_idx, set()):
                    if a.batch is None or a.batch == batch:
                        allocs.append(a)
            
            if not allocs:
                continue
                
            for day in days:
                day_ts_indices = ts_by_day[day]
                if len(day_ts_indices) < 3:
                    continue
                    
                for t_idx_pos in range(1, len(day_ts_indices) - 1):
                    t = day_ts_indices[t_idx_pos]
                    
                    active_vars_t = [self.active_vars[(a.a_idx, t)] for a in allocs if (a.a_idx, t) in self.active_vars]
                    is_active_t = self.model.NewBoolVar(f"is_act_{div}_B{batch}_t{t}")
                    if active_vars_t:
                        self.model.Add(is_active_t == sum(active_vars_t))
                    else:
                        self.model.Add(is_active_t == 0)
                        
                    has_class_before = self.model.NewBoolVar(f"has_bf_{div}_B{batch}_t{t}")
                    active_vars_before = []
                    for before_pos in range(0, t_idx_pos):
                        tb = day_ts_indices[before_pos]
                        active_vars_before.extend([self.active_vars[(a.a_idx, tb)] for a in allocs if (a.a_idx, tb) in self.active_vars])
                    
                    if active_vars_before:
                        for v in active_vars_before:
                            self.model.AddImplication(v, has_class_before)
                    else:
                        self.model.Add(has_class_before == 0)
                        
                    has_class_after = self.model.NewBoolVar(f"has_af_{div}_B{batch}_t{t}")
                    active_vars_after = []
                    for after_pos in range(t_idx_pos + 1, len(day_ts_indices)):
                        ta = day_ts_indices[after_pos]
                        active_vars_after.extend([self.active_vars[(a.a_idx, ta)] for a in allocs if (a.a_idx, ta) in self.active_vars])
                        
                    if active_vars_after:
                        for v in active_vars_after:
                            self.model.AddImplication(v, has_class_after)
                    else:
                        self.model.Add(has_class_after == 0)
                        
                    gap = self.model.NewBoolVar(f"gap_{div}_B{batch}_t{t}")
                    self.model.AddBoolOr([has_class_before.Not(), has_class_after.Not(), is_active_t, gap])
                    all_gaps.append(gap)
                    
    log_message(f"Created {len(all_gaps)} soft gap variables to minimize.", enabled=self.config.get('enable_logging', True))
    self.model.Minimize(sum(all_gaps))

TimetableScheduler.add_soft_constraints = add_soft_constraints


# In[25]:

from ortools.sat.python import cp_model
scheduler = TimetableScheduler(
    faculty_path=found_paths.get('faculty.json', 'faculty.json'),
    rooms_path=found_paths.get('rooms.json', 'rooms.json'),
    allocations_path=found_paths.get('teacher_divisions_allocations.json', 'teacher_divisions_allocations.json'),
    timeslots_path=found_paths.get('timeslots.json', 'timeslots.json')
)
scheduler.setup_data()
scheduler.load_external_allocations('external_allocations.json')
scheduler.define_decision_variables()
scheduler.define_active_variables()
scheduler.add_external_timeslot_pins()
scheduler.apply_student_constraints()
scheduler.add_teacher_conflict_constraint()
scheduler.add_year_timeslot_constraint()
scheduler.preprocess_room_capacities()
scheduler.add_room_capacity_constraint()
scheduler.add_no_self_overlap_constraint()
scheduler.add_teacher_unavailability_constraint()
scheduler.build_valid_start_positions()
scheduler.add_duration_start_pruning_constraint()
scheduler.add_frequency_constraint()
scheduler.add_soft_constraints()

# --- CONFIGURE SOLVER ---
scheduler.solver.parameters.max_time_in_seconds = scheduler.config.get('max_solver_time', 300)
scheduler.solver.parameters.num_search_workers = scheduler.config.get('num_workers', 8)
scheduler.solver.parameters.log_search_progress = True

status = scheduler.solver.Solve(scheduler.model)
scheduler.run_student_load_audit()
print('SOLVER STATUS =', scheduler.solver.StatusName(status))
if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
    print('OBJECTIVE VALUE =', scheduler.solver.ObjectiveValue())
    res = []
    for a in scheduler.allocations:
        for t in range(len(scheduler.timeslot_list)):
            v = scheduler.allocation_start_vars.get((a.a_idx, t))
            if v is not None and scheduler.solver.Value(v) == 1:
                res.append({
                    'a_idx': a.a_idx, 'ts_idx': t, 'subject': a.subject_code,
                    'year': a.year.value, 'duration': a.duration,
                    'divisions': a.divisions, 
                    'blocked_divisions': list(scheduler.effective_blocked_divisions.get(a.a_idx, a.blocked_divisions)),
                    'teachers': a.teachers, 'batch': a.batch,
                    'is_lab': a.is_lab, 'is_elective': getattr(a, 'is_elective', False),
                    'is_external': getattr(a, '_ext_id', None) is not None,
                    'external_id': getattr(a, '_ext_id', None),
                    'sessions_per_week': a.sessions_per_week,
                    'rooms_required': a.rooms_required
                })

    # --- POST-PROCESS: ASSIGN PHYSICAL ROOMS (v9 - Fixed over-allocation & overlap) ---
    with open('rooms.json', 'r', encoding='utf-8') as f:
        rooms_data = json.load(f)
    
    # Sort rooms into pools
    pool_general = [r['room_id'] for r in rooms_data if r['type'] != 'LAB' and r.get('is_active', True) and not r.get('allowed_subjects')]
    pool_oe = [r['room_id'] for r in rooms_data if r['type'] != 'LAB' and r.get('is_active', True) and 'OE' in [s.upper() for s in r.get('allowed_subjects', [])]]
    pool_elec = [r['room_id'] for r in rooms_data if r['type'] != 'LAB' and r.get('is_active', True) and 'ELECTIVE' in [s.upper() for s in r.get('allowed_subjects', [])]]
    lab_rooms = [r['room_id'] for r in rooms_data if r['type'] == 'LAB' and r.get('is_active', True)]
    
    import collections
    occupied_rooms = collections.defaultdict(set)
    
    def get_available_rooms(pool, start_t, duration, count):
        avail = []
        for r in pool:
            if all(r not in occupied_rooms[t] for t in range(start_t, start_t + duration)):
                avail.append(r)
                if len(avail) == count:
                    return avail
        return avail

    def mark_rooms_occupied(rooms, start_t, duration):
        for r in rooms:
            for t in range(start_t, start_t + duration):
                occupied_rooms[t].add(r)

    # Sort sessions by start time
    res.sort(key=lambda x: x['ts_idx'])

    def is_lab(x): return x.get('is_lab')
    def is_mdm(x): return not is_lab(x) and 'MDM' in x['subject'].upper()
    def is_oe(x): return not is_lab(x) and (x['subject'].upper().startswith('OE') or '-OE' in x['subject'].upper())
    def is_elec(x): return not is_lab(x) and x.get('is_elective') and not is_oe(x)
    def is_core(x): return not is_lab(x) and not (is_mdm(x) or is_oe(x) or is_elec(x))

    by_ts = collections.defaultdict(list)
    for r_entry in res:
        by_ts[r_entry['ts_idx']].append(r_entry)

    for ts in sorted(by_ts.keys()):
        sessions = by_ts[ts]
        
        # Priority 1: Labs
        for s in [x for x in sessions if is_lab(x)]:
            req = s.get('rooms_required', 1)
            dur = s.get('duration', 1)
            assigned = get_available_rooms(lab_rooms, ts, dur, req)
            mark_rooms_occupied(assigned, ts, dur)
            s['room'] = ', '.join(assigned) if assigned else 'TBA'
            
        # Priority 2: Core Lectures
        for s in [x for x in sessions if is_core(x)]:
            req = s.get('rooms_required', 1)
            dur = s.get('duration', 1)
            assigned = get_available_rooms(pool_general, ts, dur, req)
            mark_rooms_occupied(assigned, ts, dur)
            s['room'] = ', '.join(assigned) if assigned else 'TBA'
            
        # Priority 3: OE sessions
        for s in [x for x in sessions if is_oe(x)]:
            req = s.get('rooms_required', 1)
            dur = s.get('duration', 1)
            assigned = get_available_rooms(pool_oe, ts, dur, req)
            if len(assigned) < req:
                assigned += get_available_rooms(pool_general, ts, dur, req - len(assigned))
            mark_rooms_occupied(assigned, ts, dur)
            s['room'] = ', '.join(assigned) if assigned else 'TBA'

        # Priority 4: Elective sessions
        for s in [x for x in sessions if is_elec(x)]:
            req = s.get('rooms_required', 1)
            dur = s.get('duration', 1)
            assigned = get_available_rooms(pool_elec, ts, dur, req)
            if len(assigned) < req:
                assigned += get_available_rooms(pool_general, ts, dur, req - len(assigned))
            mark_rooms_occupied(assigned, ts, dur)
            s['room'] = ', '.join(assigned) if assigned else 'TBA'
            
        # Priority 5: MDM
        for s in [x for x in sessions if is_mdm(x)]:
            req = s.get('rooms_required', 1)
            dur = s.get('duration', 1)
            assigned = get_available_rooms(pool_oe, ts, dur, req)
            if len(assigned) < req:
                assigned += get_available_rooms(pool_elec, ts, dur, req - len(assigned))
            if len(assigned) < req:
                assigned += get_available_rooms(pool_general, ts, dur, req - len(assigned))
            mark_rooms_occupied(assigned, ts, dur)
            s['room'] = ', '.join(assigned) if assigned else 'TBA'

    with open('solve_results.json', 'w', encoding='utf-8') as f: json.dump(res, f, indent=2)
    import sys
    print("Refreshing visualization...")
    try: os.system(f'"{sys.executable}" generate_visual_timetables.py')
    except Exception as e: print(f"Visualization refresh failed: {e}")
else:
    print('No feasible solution found.')

scheduler.print_solution()


# In[26]:

print("start_vars:", len(scheduler.allocation_start_vars))
print("active_vars:", len(scheduler.active_vars))
print("allocations:", len(scheduler.allocations))
print("timeslots:", len(scheduler.timeslot_list))


# In[27]:

# -------------------------------
# Inspect result
# -------------------------------
if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
    scheduler.print_solution()
    scheduler.assert_no_teacher_overlap()
else:
    print("[ERR] No feasible timetable found")


