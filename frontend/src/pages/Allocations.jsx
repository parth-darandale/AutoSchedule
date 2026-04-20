import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Calendar, Search, Plus, Trash2, Edit2, X, Check, AlertCircle } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

const Allocations = () => {
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  
  const [editForm, setEditForm] = useState({});
  const [showAddForm, setShowAddForm] = useState(false);
  
  const defaultFormState = {
    allocation_id: '',
    year: 'FY1',
    type: 'core_lecture',
    subject_code: '',
    division_id: '',
    divisions: '',
    teacher_id: '',
    teachers: '',
    batch_number: '',
    sessions_per_week: 1,
    hours_per_session: 1,
    rooms_required: 1,
    day_num: 0,
    start_time: '09:00 AM',
    blocks_all_year_divisions: false,
    blocked_divisions: ''
  };
  
  const [newForm, setNewForm] = useState(defaultFormState);

  const fetchAllocations = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/allocations`);
      setAllocations(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllocations();
  }, []);

  const confirmDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/allocations/${id}`);
      setDeletingId(null);
      fetchAllocations();
    } catch (err) {
      alert("Delete failed: " + err.message);
      setDeletingId(null);
    }
  };

  const handleEdit = (a) => {
    setEditingId(a.allocation_id);
    setEditForm({
      ...a,
      divisions: a.divisions ? a.divisions.join(', ') : '',
      teachers: a.teachers ? a.teachers.join(', ') : '',
      blocked_divisions: a.blocked_divisions ? a.blocked_divisions.join(', ') : '',
      batch_number: a.batch_number || '',
      day_num: a.day_num || 0
    });
  };

  const formatPayload = (formVal) => {
    const payload = { ...formVal };
    // Convert comma strings to arrays
    if (typeof payload.divisions === 'string') {
      payload.divisions = payload.divisions.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (typeof payload.teachers === 'string') {
      payload.teachers = payload.teachers.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (typeof payload.blocked_divisions === 'string') {
      payload.blocked_divisions = payload.blocked_divisions.split(',').map(s => s.trim()).filter(Boolean);
    }
    
    // Clean up empty batch number
    if (payload.batch_number === '') delete payload.batch_number;

    return payload;
  };

  const saveEdit = async () => {
    try {
      const payload = formatPayload(editForm);
      await axios.put(`${API_BASE}/allocations/${editingId}`, payload);
      setEditingId(null);
      fetchAllocations();
    } catch (err) {
      alert("Update failed: " + (err.response?.data?.message || err.message));
    }
  };

  const handleAdd = async () => {
    try {
      if (!newForm.allocation_id || !newForm.subject_code) {
         return alert("Allocation ID and Subject Code are required.");
      }
      const payload = formatPayload(newForm);
      await axios.post(`${API_BASE}/allocations`, payload);
      setShowAddForm(false);
      setNewForm(defaultFormState);
      fetchAllocations();
    } catch (err) {
      alert("Add failed: " + (err.response?.data?.message || err.message));
    }
  };

  const DynamicFields = ({ formState, setFormState, isEdit = false }) => {
    const type = formState.type;
    
    return (
      <>
        {/* Core Lecture specific fields */}
        {type === 'core_lecture' && (
          <>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Division ID</label>
              <input className="input-field" value={formState.division_id || ''} onChange={e => setFormState({...formState, division_id: e.target.value})} placeholder="e.g. A" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Teacher ID</label>
              <input className="input-field" value={formState.teacher_id || ''} onChange={e => setFormState({...formState, teacher_id: e.target.value})} placeholder="e.g. JS" />
            </div>
          </>
        )}

        {/* Core Lab specific fields */}
        {type === 'core_lab' && (
          <>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Division ID</label>
              <input className="input-field" value={formState.division_id || ''} onChange={e => setFormState({...formState, division_id: e.target.value})} placeholder="e.g. A" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Batch Number</label>
              <input className="input-field" type="number" value={formState.batch_number || ''} onChange={e => setFormState({...formState, batch_number: e.target.value})} placeholder="e.g. 1" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Teacher ID</label>
              <input className="input-field" value={formState.teacher_id || ''} onChange={e => setFormState({...formState, teacher_id: e.target.value})} placeholder="e.g. JS" />
            </div>
          </>
        )}

        {/* Elective Lecture specific fields */}
        {type === 'elective_lecture' && (
          <>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Divisions (comma-separated)</label>
              <input className="input-field" value={formState.divisions || ''} onChange={e => setFormState({...formState, divisions: e.target.value})} placeholder="e.g. A, B" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Teacher IDs (comma-separated)</label>
              <input className="input-field" value={formState.teachers || ''} onChange={e => setFormState({...formState, teachers: e.target.value})} placeholder="e.g. JS, PR" />
            </div>
          </>
        )}

        {/* Elective Lab specific fields */}
        {type === 'elective_lab' && (
          <>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Divisions (comma-separated)</label>
              <input className="input-field" value={formState.divisions || ''} onChange={e => setFormState({...formState, divisions: e.target.value})} placeholder="e.g. A, B" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Batch Number</label>
              <input className="input-field" type="number" value={formState.batch_number || ''} onChange={e => setFormState({...formState, batch_number: e.target.value})} placeholder="e.g. 1" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Teacher IDs (comma-separated)</label>
              <input className="input-field" value={formState.teachers || ''} onChange={e => setFormState({...formState, teachers: e.target.value})} placeholder="e.g. JS, PR" />
            </div>
            <div>
               <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Blocked Divisions</label>
               <input className="input-field" value={formState.blocked_divisions || ''} onChange={e => setFormState({...formState, blocked_divisions: e.target.value})} placeholder="e.g. A, B" />
            </div>
          </>
        )}

        {/* External specific fields */}
        {type === 'external' && (
          <>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Teacher IDs (comma-separated)</label>
              <input className="input-field" value={formState.teachers || ''} onChange={e => setFormState({...formState, teachers: e.target.value})} placeholder="e.g. JS, PR" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Day Number (0-4)</label>
              <input className="input-field" type="number" value={formState.day_num} onChange={e => setFormState({...formState, day_num: parseInt(e.target.value)})} min="0" max="4" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Start Time</label>
              <input className="input-field" value={formState.start_time || ''} onChange={e => setFormState({...formState, start_time: e.target.value})} placeholder="e.g. 09:00 AM" />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Batch Num (optional)</label>
              <input className="input-field" type="number" value={formState.batch_number || ''} onChange={e => setFormState({...formState, batch_number: e.target.value})} />
            </div>
            <div>
               <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Blocks All Year Divs?</label>
               <select className="input-field" value={formState.blocks_all_year_divisions ? 'yes' : 'no'} onChange={e => setFormState({...formState, blocks_all_year_divisions: e.target.value === 'yes'})}>
                 <option value="no">No</option>
                 <option value="yes">Yes</option>
               </select>
            </div>
            {!formState.blocks_all_year_divisions && (
              <div>
                 <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Blocked Divisions</label>
                 <input className="input-field" value={formState.blocked_divisions || ''} onChange={e => setFormState({...formState, blocked_divisions: e.target.value})} placeholder="e.g. A, B" />
              </div>
            )}
          </>
        )}
        
        {/* Common Fields for Lab types / External */}
        {(type === 'core_lab' || type === 'elective_lab' || type === 'external') && (
           <div>
             <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Rooms Reqd</label>
             <input className="input-field" type="number" value={formState.rooms_required} onChange={e => setFormState({...formState, rooms_required: parseInt(e.target.value)})} min="1" />
           </div>
        )}
      </>
    );
  };

  return (
    <div className="animate-fade-in">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div>
          <h1 style={{ fontSize: '36px', marginBottom: '8px' }}>Allocations</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage teacher-division and external allocations.</p>
        </div>
        <button className="premium-btn" onClick={() => setShowAddForm(true)}>
          <Plus size={18} />
          Add Allocation
        </button>
      </header>

      {showAddForm && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px', border: '1px solid var(--accent-primary)' }}>
          <h3 style={{ marginBottom: '16px' }}>Add New Allocation</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px', alignItems: 'end' }}>
            
            {/* Base Fields */}
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Allocation ID</label>
              <input className="input-field" value={newForm.allocation_id} onChange={e => setNewForm({...newForm, allocation_id: e.target.value})} placeholder="e.g. FY1-CPPS-A" />
            </div>
            
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Year</label>
              <select className="input-field" value={newForm.year} onChange={e => setNewForm({...newForm, year: e.target.value})}>
                <option value="FY1">FY1</option>
                <option value="SY">SY</option>
                <option value="TY">TY</option>
                <option value="FY">FY</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Type</label>
              <select className="input-field" value={newForm.type} onChange={e => setNewForm({...newForm, type: e.target.value})}>
                <option value="core_lecture">Core Lecture</option>
                <option value="core_lab">Core Lab</option>
                <option value="elective_lecture">Elective Lecture</option>
                <option value="elective_lab">Elective Lab</option>
                <option value="external">External / Shared</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Subject Code</label>
              <input className="input-field" value={newForm.subject_code} onChange={e => setNewForm({...newForm, subject_code: e.target.value})} placeholder="e.g. CPPS" />
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Sessions/Week</label>
              <input className="input-field" type="number" value={newForm.sessions_per_week} onChange={e => setNewForm({...newForm, sessions_per_week: parseInt(e.target.value)})} min="1" />
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Hours/Session</label>
              <input className="input-field" type="number" value={newForm.hours_per_session} onChange={e => setNewForm({...newForm, hours_per_session: parseInt(e.target.value)})} min="1" />
            </div>

            {/* Dynamic Type-based Fields */}
            <DynamicFields formState={newForm} setFormState={setNewForm} />

            <div style={{ display: 'flex', gap: '8px', gridColumn: '1 / -1', marginTop: '8px' }}>
              <button className="premium-btn" onClick={handleAdd}>Save</button>
              <button className="premium-btn" style={{ background: 'transparent' }} onClick={() => setShowAddForm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="glass-card" style={{ padding: '0', overflowX: 'auto', maxHeight: '800px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '1000px' }}>
          <thead style={{ background: 'rgba(255,255,255,0.02)', color: 'var(--text-secondary)', textTransform: 'uppercase', fontSize: '12px', letterSpacing: '1px', position: 'sticky', top: 0, zIndex: 10 }}>
            <tr>
              <th style={{ padding: '20px' }}>ID / Subject</th>
              <th style={{ padding: '20px' }}>Type & Year</th>
              <th style={{ padding: '20px' }}>Structure</th>
              <th style={{ padding: '20px' }}>Specifics</th>
              <th style={{ padding: '20px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading allocations...</td></tr>
            ) : allocations.map(a => (
              <React.Fragment key={a.allocation_id}>
                <tr style={{ borderBottom: deletingId === a.allocation_id ? 'none' : '1px solid var(--border-glass)', background: editingId === a.allocation_id ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                  
                  {/* Column 1: Core ID & Subject */}
                  <td style={{ padding: '20px', verticalAlign: 'top' }}>
                    {editingId === a.allocation_id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <input className="input-field" value={editForm.allocation_id} disabled style={{ opacity: 0.5 }} />
                        <input className="input-field" value={editForm.subject_code} onChange={e => setEditForm({...editForm, subject_code: e.target.value})} placeholder="Subject" />
                      </div>
                    ) : (
                      <>
                        <div style={{ fontWeight: 'bold', color: 'var(--accent-primary)', marginBottom: '4px' }}>{a.allocation_id}</div>
                        <div style={{ fontSize: '14px' }}>{a.subject_code}</div>
                      </>
                    )}
                  </td>

                  {/* Column 2: Type & Year */}
                  <td style={{ padding: '20px', verticalAlign: 'top' }}>
                    {editingId === a.allocation_id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <select className="input-field" value={editForm.year} onChange={e => setEditForm({...editForm, year: e.target.value})}>
                          <option value="FY1">FY1</option>
                          <option value="SY">SY</option>
                          <option value="TY">TY</option>
                          <option value="FY">FY</option>
                        </select>
                        <select className="input-field" value={editForm.type} onChange={e => setEditForm({...editForm, type: e.target.value})}>
                          <option value="core_lecture">Core Lecture</option>
                          <option value="core_lab">Core Lab</option>
                          <option value="elective_lecture">Elective Lecture</option>
                          <option value="elective_lab">Elective Lab</option>
                          <option value="external">External</option>
                        </select>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'inline-block', padding: '4px 8px', background: 'rgba(255,255,255,0.1)', borderRadius: '6px', fontSize: '11px', marginBottom: '6px' }}>{a.year}</div>
                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{a.type.replace('_', ' ')}</div>
                      </>
                    )}
                  </td>

                  {/* Column 3: Hours/Sessions/Rooms */}
                  <td style={{ padding: '20px', verticalAlign: 'top' }}>
                     {editingId === a.allocation_id ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          <input className="input-field" type="number" placeholder="Sess/Wk" title="Sessions/Week" value={editForm.sessions_per_week} onChange={e => setEditForm({...editForm, sessions_per_week: parseInt(e.target.value)})} min="1" />
                          <input className="input-field" type="number" placeholder="Hrs/Sess" title="Hours/Session" value={editForm.hours_per_session} onChange={e => setEditForm({...editForm, hours_per_session: parseInt(e.target.value)})} min="1" />
                        </div>
                     ) : (
                       <div style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                         <span>{a.sessions_per_week} sessions/wk</span>
                         <span>{a.hours_per_session} hrs/session</span>
                         {(a.type.includes('lab') || a.type === 'external') && <span>{a.rooms_required} rooms reqd</span>}
                       </div>
                     )}
                  </td>

                  {/* Column 4: Dynamic Specifics */}
                  <td style={{ padding: '20px', verticalAlign: 'top' }}>
                    {editingId === a.allocation_id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                         <DynamicFields formState={editForm} setFormState={setEditForm} isEdit={true} />
                      </div>
                    ) : (
                       <div style={{ fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {(a.division_id) && <span><strong style={{ color: 'var(--text-primary)' }}>Div:</strong> {a.division_id}</span>}
                          {(a.divisions && a.divisions.length > 0) && <span><strong style={{ color: 'var(--text-primary)' }}>Divs:</strong> {a.divisions.join(', ')}</span>}
                          {(a.teacher_id) && <span><strong style={{ color: 'var(--text-primary)' }}>Teacher:</strong> {a.teacher_id}</span>}
                          {(a.teachers && a.teachers.length > 0) && <span><strong style={{ color: 'var(--text-primary)' }}>Teachers:</strong> {a.teachers.join(', ')}</span>}
                          {(a.batch_number) && <span><strong style={{ color: 'var(--text-primary)' }}>Batch:</strong> {a.batch_number}</span>}
                          {a.type === 'external' && (
                             <>
                               <span><strong style={{ color: 'var(--text-primary)' }}>Day:</strong> {a.day_num}</span>
                               <span><strong style={{ color: 'var(--text-primary)' }}>Time:</strong> {a.start_time}</span>
                             </>
                          )}
                       </div>
                    )}
                  </td>

                  {/* Actions */}
                  <td style={{ padding: '20px', verticalAlign: 'top' }}>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      {editingId === a.allocation_id ? (
                        <>
                          <button onClick={saveEdit} style={{ color: '#10b981', background: 'none', border: 'none', cursor: 'pointer' }}><Check size={18} /></button>
                          <button onClick={() => setEditingId(null)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => handleEdit(a)} style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}><Edit2 size={18} /></button>
                          <button onClick={() => setDeletingId(a.allocation_id)} style={{ color: 'rgba(239, 68, 68, 0.6)', background: 'none', border: 'none', cursor: 'pointer' }}><Trash2 size={18} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>

                {deletingId === a.allocation_id && (
                  <tr style={{ borderBottom: '1px solid var(--border-glass)' }}>
                    <td colSpan="5" style={{ padding: '0 20px 20px 20px' }}>
                       <div style={{ padding: '12px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         <p style={{ fontSize: '13px', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                           <AlertCircle size={14} /> Delete allocation "{a.allocation_id}"? This will permanently remove it from the required timetable generation.
                         </p>
                         <div style={{ display: 'flex', gap: '8px' }}>
                           <button onClick={() => confirmDelete(a.allocation_id)} style={{ padding: '6px 16px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}>Yes, Delete</button>
                           <button onClick={() => setDeletingId(null)} style={{ padding: '6px 16px', background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-glass)', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Cancel</button>
                         </div>
                       </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Allocations;
