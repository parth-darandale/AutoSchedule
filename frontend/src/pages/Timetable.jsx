import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Download, Filter, ChevronLeft, ChevronRight } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const Timetable = () => {
  const [solution, setSolution] = useState(null);
  const [timeslots, setTimeslots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewYear, setViewYear] = useState('FY1');
  const [viewDivision, setViewDivision] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [solRes, tsRes] = await Promise.all([
          axios.get(`${API_BASE}/scheduler/latest`),
          axios.get(`${API_BASE}/data/timeslots`)
        ]);
        setSolution(solRes.data);
        setTimeslots(tsRes.data);
      } catch (err) {
        console.error('Error fetching timetable:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Auto-select Div A whenever the year changes
  useEffect(() => {
    if (solution && solution.data) {
      const targetDiv = `${viewYear}-A`;
      // Check if this division actually exists in the current year's data
      const exists = solution.data.some(e => e.year === viewYear && e.divisions.includes(targetDiv));
      if (exists) {
        setViewDivision(targetDiv);
      } else {
        // Fallback to first available if A doesn't exist
        const available = [...new Set(solution.data.filter(e => e.year === viewYear).flatMap(e => e.divisions))]
          .filter(d => d.endsWith('-A') || d.endsWith('-B') || d.endsWith('-C') || d.endsWith('-D'))
          .sort();
        if (available.length > 0) setViewDivision(available[0]);
      }
    }
  }, [viewYear, solution]);

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading Timetable...</div>;
  if (!solution) return <div style={{ padding: '40px', textAlign: 'center' }}>No timetable generated yet. Run the solver from the Dashboard.</div>;

  const entries = solution.data || [];
  
  // Filter by year and division
  const filteredEntries = entries.filter(e => {
    if (e.year !== viewYear) return false;
    if (viewDivision && !e.divisions.some(d => d.includes(viewDivision))) return false;
    return true;
  });

  // Get unique divisions for the selected year, filtered to A, B, C, D only
  const yearDivisions = [...new Set(entries.filter(e => e.year === viewYear).flatMap(e => e.divisions))]
    .filter(d => d.endsWith('-A') || d.endsWith('-B') || d.endsWith('-C') || d.endsWith('-D'))
    .sort();

  // Organize entries by stable ID (day + start_time)
  const grid = {}; // day -> timeKey -> entry
  filteredEntries.forEach(e => {
    const ts = timeslots[e.ts_idx];
    if (!ts) return;
    if (!grid[ts.day]) grid[ts.day] = {};
    const timeKey = `${ts.start_time}-${ts.end_time}`;
    grid[ts.day][timeKey] = e;
  });

  // Unique timeslots by time range (ignoring day) sorted by start time
  const uniqueTimeSlots = [];
  const timeMap = new Set();
  timeslots.forEach(ts => {
    const key = `${ts.start_time}-${ts.end_time}`;
    if (!timeMap.has(key)) {
      uniqueTimeSlots.push(ts);
      timeMap.add(key);
    }
  });
  
  uniqueTimeSlots.sort((a, b) => a.start_time.localeCompare(b.start_time));

  const handleExport = () => {
    const headers = ['Time', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const rows = uniqueTimeSlots.map(uts => {
      const timeKey = `${uts.start_time}-${uts.end_time}`;
      const rowLabel = `${uts.start_time} - ${uts.end_time}`;
      const dayCells = DAYS.map(day => {
        const entry = grid[day]?.[timeKey];
        if (!entry) return '';
        const parts = [
          entry.subject,
          entry.teachers?.join(' / ') || '',
          entry.room ? `Room: ${entry.room}` : '',
          entry.batch ? `Batch ${entry.batch}` : '',
          entry.is_lab ? '[LAB]' : ''
        ].filter(Boolean);
        // Wrap in quotes to handle commas inside cell values
        return `"${parts.join(' | ')}"`;
      });
      return [rowLabel, ...dayCells].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `autoschedule_${viewYear}_${viewDivision}_timetable.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-in" style={{ padding: '20px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div>
          <h1 style={{ 
            fontSize: '48px', 
            fontWeight: '800', 
            background: 'linear-gradient(to right, #fff, #94a3b8)', 
            WebkitBackgroundClip: 'text', 
            WebkitTextFillColor: 'transparent',
            letterSpacing: '-1.5px',
            marginBottom: '10px'
          }}>
            Timetable
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '18px' }}>
            Generated optimized schedule for the current academic session.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '16px' }}>
          <button className="premium-btn" onClick={handleExport} style={{ 
            background: 'rgba(255,255,255,0.05)', 
            color: 'white', 
            border: '1px solid var(--border-glass)',
            padding: '12px 24px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            cursor: 'pointer',
            transition: 'all 0.3s ease'
          }}>
            <Download size={20} />
            Export Schedule
          </button>
        </div>
      </header>

      {/* Advanced Filters */}
      <div className="glass-card" style={{ 
        padding: '24px', 
        marginBottom: '40px', 
        display: 'flex', 
        gap: '30px', 
        alignItems: 'center',
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid var(--border-glass)',
        borderRadius: '20px',
        backdropFilter: 'blur(20px)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px' }}>Academic Year:</span>
          <div style={{ display: 'flex', background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '12px', border: '1px solid var(--border-glass)' }}>
            {['FY1', 'SY', 'TY', 'FY'].map(y => (
              <button 
                key={y}
                onClick={() => setViewYear(y)}
                style={{
                  padding: '8px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  background: viewYear === y ? 'var(--accent-primary)' : 'transparent',
                  color: 'white',
                  cursor: 'pointer',
                  fontWeight: '700',
                  fontSize: '14px',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: viewYear === y ? '0 4px 12px rgba(139, 92, 246, 0.3)' : 'none'
                }}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <div style={{ height: '32px', width: '1px', background: 'var(--border-glass)' }}></div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px' }}>Division:</span>
          <select 
            value={viewDivision}
            onChange={(e) => setViewDivision(e.target.value)}
            style={{ 
              background: 'rgba(0,0,0,0.2)', 
              color: 'white', 
              border: '1px solid var(--border-glass)', 
              padding: '10px 16px', 
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
              outline: 'none'
            }}
          >
            {yearDivisions.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
      </div>

      {/* Grid Rendering */}
      <div className="glass-card" style={{ 
        padding: '0', 
        overflow: 'hidden', 
        borderRadius: '24px',
        border: '1px solid var(--border-glass)',
        background: 'rgba(255,255,255,0.01)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                <th style={{ padding: '24px', borderRight: '1px solid var(--border-glass)', borderBottom: '1px solid var(--border-glass)', width: '160px', color: 'var(--text-secondary)', fontVariant: 'small-caps', letterSpacing: '1px' }}>Timeline</th>
                {DAYS.map(day => (
                  <th key={day} style={{ padding: '24px', borderRight: '1px solid var(--border-glass)', borderBottom: '1px solid var(--border-glass)', color: 'white', fontWeight: '700', fontSize: '16px' }}>{day}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {uniqueTimeSlots.map((uts, globalIdx) => {
                const timeKey = `${uts.start_time}-${uts.end_time}`;
                return (
                  <tr key={globalIdx} style={{ borderBottom: '1px solid var(--border-glass)' }}>
                    <td style={{ padding: '24px', borderRight: '1px solid var(--border-glass)', textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                      <div style={{ fontWeight: '800', fontSize: '16px', color: 'white' }}>{uts.start_time}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px', opacity: '0.7' }}>{uts.end_time}</div>
                      <div style={{ 
                        fontSize: '10px', 
                        marginTop: '12px', 
                        padding: '4px 8px', 
                        background: 'rgba(255,255,255,0.05)', 
                        borderRadius: '6px',
                        display: 'inline-block',
                        color: 'var(--text-secondary)'
                      }}>Slot {uts.slot_num}</div>
                    </td>
                    {DAYS.map(day => {
                      const entry = grid[day]?.[timeKey];

                      if (!entry) return (
                        <td key={day} style={{ 
                          borderRight: '1px solid var(--border-glass)', 
                          background: 'rgba(0,0,0,0.15)',
                          position: 'relative'
                        }}>
                          <div style={{ position: 'absolute', inset: '0', opacity: '0.05', backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '20px 20px' }}></div>
                        </td>
                      );

                      return (
                        <td key={day} style={{ 
                          padding: '16px', 
                          borderRight: '1px solid var(--border-glass)',
                          background: entry.is_lab ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.15), rgba(139, 92, 246, 0.05))' : 'linear-gradient(135deg, rgba(217, 70, 239, 0.08), rgba(217, 70, 239, 0.02))',
                          position: 'relative',
                          verticalAlign: 'top',
                          transition: 'all 0.3s ease',
                          cursor: 'default'
                        }}>
                          <div style={{ 
                            position: 'absolute', 
                            top: '0', 
                            left: '0', 
                            bottom: '0', 
                            width: '5px', 
                            background: entry.is_lab ? 'var(--accent-primary)' : 'var(--accent-secondary)',
                            borderRadius: '0 4px 4px 0',
                            boxShadow: `2px 0 10px ${entry.is_lab ? 'rgba(139, 92, 246, 0.4)' : 'rgba(217, 70, 239, 0.4)'}`
                          }}></div>
                          <div style={{ paddingLeft: '12px' }}>
                            <div style={{ fontWeight: '800', fontSize: '14px', marginBottom: '8px', color: 'white', lineHeight: '1.4' }}>{entry.subject}</div>
                            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ width: '6px', height: '6px', background: 'var(--text-secondary)', borderRadius: '50%', opacity: '0.5' }}></span>
                              {entry.teachers.join(', ')}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
                              {entry.divisions.map(d => (
                                <span key={d} style={{ 
                                  fontSize: '10px', 
                                  padding: '3px 8px', 
                                  background: 'rgba(255,255,255,0.08)', 
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  borderRadius: '6px',
                                  color: 'white',
                                  fontWeight: '600'
                                }}>{d}</span>
                              ))}
                            </div>
                            <div style={{ 
                              fontSize: '12px', 
                              fontWeight: '700', 
                              color: entry.is_lab ? '#c4b5fd' : '#f5d0fe',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}>
                              <span style={{ opacity: '0.6', fontWeight: '400' }}>Room:</span> {entry.room}
                            </div>
                            {entry.batch && (
                              <div style={{ 
                                fontSize: '10px', 
                                background: 'white', 
                                color: 'black', 
                                fontWeight: '800',
                                display: 'inline-block', 
                                padding: '2px 8px', 
                                borderRadius: '6px', 
                                marginTop: '10px',
                                textTransform: 'uppercase'
                              }}>
                                Batch {entry.batch}
                              </div>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Timetable;
