import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { DoorOpen, Search, Plus, Trash2, Edit2, X, Check, AlertCircle } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

const Rooms = () => {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [editForm, setEditForm] = useState({ type: 'CLASSROOM', is_active: true, allowed_subjects: '' });
  const [showAddForm, setShowAddForm] = useState(false);
  const [newForm, setNewForm] = useState({ room_id: '', type: 'CLASSROOM', is_active: true, allowed_subjects: '' });

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/rooms`);
      setRooms(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const confirmDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/rooms/${id}`);
      setDeletingId(null);
      fetchRooms();
    } catch (err) {
      alert("Delete failed: " + err.message);
      setDeletingId(null);
    }
  };

  const handleEdit = (r) => {
    setEditingId(r.room_id);
    setEditForm({ 
      type: r.type, 
      is_active: r.is_active, 
      allowed_subjects: r.allowed_subjects ? r.allowed_subjects.join(', ') : '' 
    });
  };

  const saveEdit = async () => {
    try {
      const payload = {
        ...editForm,
        allowed_subjects: editForm.allowed_subjects.split(',').map(s => s.trim()).filter(s => s !== '')
      };
      await axios.put(`${API_BASE}/rooms/${editingId}`, payload);
      setEditingId(null);
      fetchRooms();
    } catch (err) {
      alert("Update failed: " + (err.response?.data?.message || err.message));
    }
  };

  const handleAdd = async () => {
    try {
      const payload = {
        ...newForm,
        allowed_subjects: newForm.allowed_subjects.split(',').map(s => s.trim()).filter(s => s !== '')
      };
      await axios.post(`${API_BASE}/rooms`, payload);
      setShowAddForm(false);
      setNewForm({ room_id: '', type: 'CLASSROOM', is_active: true, allowed_subjects: '' });
      fetchRooms();
    } catch (err) {
      alert("Add failed: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="animate-fade-in">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div>
          <h1 style={{ fontSize: '36px', marginBottom: '8px' }}>Rooms</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Configure classroom and laboratory capacity.</p>
        </div>
        <button className="premium-btn" onClick={() => setShowAddForm(true)}>
          <Plus size={18} />
          Add Room
        </button>
      </header>

      {showAddForm && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px', border: '1px solid var(--accent-primary)' }}>
          <h3 style={{ marginBottom: '16px' }}>Add New Room</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 2fr auto', gap: '12px', alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Room ID</label>
              <input 
                className="input-field" 
                value={newForm.room_id} 
                onChange={e => setNewForm({...newForm, room_id: e.target.value})} 
                placeholder="e.g. 6101"
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Type</label>
              <select className="input-field" value={newForm.type} onChange={e => setNewForm({...newForm, type: e.target.value})}>
                <option value="CLASSROOM">Classroom</option>
                <option value="LAB">Laboratory</option>
              </select>
            </div>
            <div>
               <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Status</label>
               <select className="input-field" value={newForm.is_active} onChange={e => setNewForm({...newForm, is_active: e.target.value === 'true'})}>
                 <option value="true">Active</option>
                 <option value="false">Inactive</option>
               </select>
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Allowed Subjects (comma-separated)</label>
              <input 
                className="input-field" 
                value={newForm.allowed_subjects} 
                onChange={e => setNewForm({...newForm, allowed_subjects: e.target.value})} 
                placeholder="e.g. MDM, OE"
              />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="premium-btn" onClick={handleAdd}>Save</button>
              <button className="premium-btn" style={{ background: 'transparent' }} onClick={() => setShowAddForm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '24px' }}>
        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading rooms...</p>
        ) : rooms.map(room => (
          <div key={room.room_id} className="glass-card" style={{ padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ width: '100%', marginRight: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <span style={{ 
                  color: room.type === 'LAB' ? 'var(--accent-primary)' : '#10b981',
                  background: room.type === 'LAB' ? 'rgba(139,92,246,0.1)' : 'rgba(16,185,129,0.1)',
                  padding: '4px',
                  borderRadius: '6px'
                }}>
                  <DoorOpen size={20} />
                </span>
                <h3 style={{ fontSize: '20px' }}>Room {room.room_id}</h3>
              </div>
              
              <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
                {editingId === room.room_id ? (
                  <select className="input-field" style={{ margin: 0, padding: '4px 8px' }} value={editForm.type} onChange={e => setEditForm({...editForm, type: e.target.value})}>
                    <option value="CLASSROOM">CLASSROOM</option>
                    <option value="LAB">LAB</option>
                  </select>
                ) : (
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)', background: 'rgba(255,255,255,0.05)', padding: '2px 10px', borderRadius: '12px', border: '1px solid var(--border-glass)' }}>
                    {room.type}
                  </span>
                )}

                {editingId === room.room_id ? (
                  <select className="input-field" style={{ margin: 0, padding: '4px 8px' }} value={editForm.is_active} onChange={e => setEditForm({...editForm, is_active: e.target.value === 'true'})}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                ) : (
                  <span style={{ 
                    fontSize: '13px', 
                    color: room.is_active ? '#10b981' : '#ef4444', 
                    background: room.is_active ? 'rgba(16,185,129,0.1)' : 'rgba(239, 68, 68, 0.1)', 
                    padding: '2px 10px', borderRadius: '12px', border: `1px solid ${room.is_active ? 'rgba(16,185,129,0.2)' : 'rgba(239, 68, 68, 0.2)'}`
                  }}>
                    {room.is_active ? 'Active' : 'Inactive'}
                  </span>
                )}
              </div>
              
              {editingId === room.room_id ? (
                 <div style={{ marginTop: '12px' }}>
                   <label style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Allowed Subjects (comma-separated)</label>
                   <input 
                     className="input-field" 
                     style={{ padding: '6px 10px', fontSize: '13px' }}
                     value={editForm.allowed_subjects} 
                     onChange={e => setEditForm({...editForm, allowed_subjects: e.target.value})} 
                     placeholder="e.g. MDM, OE"
                   />
                 </div>
              ) : (
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  {room.allowed_subjects && room.allowed_subjects.length > 0 
                    ? `Restricted to: ${room.allowed_subjects.join(', ')}` 
                    : 'Open to all subjects'}
                </p>
              )}

              {deletingId === room.room_id && (
                <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px' }}>
                  <p style={{ fontSize: '13px', color: '#ef4444', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertCircle size={14} /> Are you sure you want to delete this room?
                  </p>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => confirmDelete(room.room_id)} style={{ padding: '4px 12px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: '500' }}>Yes, Delete</button>
                    <button onClick={() => setDeletingId(null)} style={{ padding: '4px 12px', background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-glass)', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}>Cancel</button>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {editingId === room.room_id ? (
                <>
                  <button onClick={saveEdit} style={{ color: '#10b981', background: 'none', border: 'none', cursor: 'pointer' }}><Check size={18} /></button>
                  <button onClick={() => setEditingId(null)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
                </>
              ) : (
                <>
                  <button onClick={() => handleEdit(room)} style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}><Edit2 size={18} /></button>
                  <button onClick={() => setDeletingId(room.room_id)} style={{ color: 'rgba(239, 68, 68, 0.5)', background: 'none', border: 'none', cursor: 'pointer' }}><Trash2 size={18} /></button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Rooms;
