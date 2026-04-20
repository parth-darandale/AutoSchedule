import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, Search, Plus, Trash2, Edit2, X, Check, AlertCircle } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

const Faculty = () => {
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', is_active: true });
  const [showAddForm, setShowAddForm] = useState(false);
  const [newForm, setNewForm] = useState({ faculty_id: '', name: '', is_active: true });

  const fetchFaculty = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/faculty`);
      setFaculty(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFaculty();
  }, []);

  const confirmDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/faculty/${id}`);
      setDeletingId(null);
      fetchFaculty();
    } catch (err) {
      alert("Delete failed: " + err.message);
      setDeletingId(null);
    }
  };

  const handleEdit = (f) => {
    setEditingId(f.faculty_id);
    setEditForm({ name: f.name, is_active: f.is_active });
  };

  const saveEdit = async () => {
    try {
      await axios.put(`${API_BASE}/faculty/${editingId}`, editForm);
      setEditingId(null);
      fetchFaculty();
    } catch (err) {
      alert("Update failed: " + err.message);
    }
  };

  const handleAdd = async () => {
    try {
      await axios.post(`${API_BASE}/faculty`, newForm);
      setShowAddForm(false);
      setNewForm({ faculty_id: '', name: '', is_active: true });
      fetchFaculty();
    } catch (err) {
      alert("Add failed: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="animate-fade-in">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <div>
          <h1 style={{ fontSize: '36px', marginBottom: '8px' }}>Faculty</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage your teaching staff and their availability.</p>
        </div>
        <button className="premium-btn" onClick={() => setShowAddForm(true)}>
          <Plus size={18} />
          Add Faculty
        </button>
      </header>

      {showAddForm && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px', border: '1px solid var(--accent-primary)' }}>
          <h3 style={{ marginBottom: '16px' }}>Add New Faculty</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr auto', gap: '12px', alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>ID</label>
              <input 
                className="input-field" 
                value={newForm.faculty_id} 
                onChange={e => setNewForm({...newForm, faculty_id: e.target.value})} 
                placeholder="e.g. JS"
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Name</label>
              <input 
                className="input-field" 
                value={newForm.name} 
                onChange={e => setNewForm({...newForm, name: e.target.value})} 
                placeholder="Full Name"
              />
            </div>
            <div>
               <label style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Status</label>
               <select className="input-field" value={newForm.is_active} onChange={e => setNewForm({...newForm, is_active: e.target.value === 'true'})}>
                 <option value="true">Active</option>
                 <option value="false">Inactive</option>
               </select>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="premium-btn" onClick={handleAdd}>Save</button>
              <button className="premium-btn" style={{ background: 'transparent' }} onClick={() => setShowAddForm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="glass-card" style={{ padding: '0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ background: 'rgba(255,255,255,0.02)', color: 'var(--text-secondary)', textTransform: 'uppercase', fontSize: '12px', letterSpacing: '1px' }}>
            <tr>
              <th style={{ padding: '20px' }}>Faculty ID</th>
              <th style={{ padding: '20px' }}>Name</th>
              <th style={{ padding: '20px' }}>Status</th>
              <th style={{ padding: '20px' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading faculty data...</td></tr>
            ) : faculty.map(f => (
              <React.Fragment key={f.faculty_id}>
                <tr style={{ borderBottom: deletingId === f.faculty_id ? 'none' : '1px solid var(--border-glass)' }}>
                  <td style={{ padding: '20px', fontWeight: 'bold', color: 'var(--accent-primary)' }}>{f.faculty_id}</td>
                  <td style={{ padding: '20px' }}>
                    {editingId === f.faculty_id ? (
                      <input className="input-field" value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} />
                    ) : (
                      f.name
                    )}
                  </td>
                  <td style={{ padding: '20px' }}>
                    {editingId === f.faculty_id ? (
                      <select className="input-field" value={editForm.is_active} onChange={e => setEditForm({...editForm, is_active: e.target.value === 'true'})}>
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                      </select>
                    ) : (
                      <span style={{ 
                        padding: '4px 12px', borderRadius: '20px', fontSize: '12px', 
                        background: f.is_active ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        color: f.is_active ? '#10b981' : '#ef4444'
                      }}>{f.is_active ? 'Active' : 'Inactive'}</span>
                    )}
                  </td>
                  <td style={{ padding: '20px' }}>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      {editingId === f.faculty_id ? (
                        <>
                          <button onClick={saveEdit} style={{ color: '#10b981', background: 'none', border: 'none', cursor: 'pointer' }}><Check size={18} /></button>
                          <button onClick={() => setEditingId(null)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => handleEdit(f)} style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}><Edit2 size={18} /></button>
                          <button onClick={() => setDeletingId(f.faculty_id)} style={{ color: 'rgba(239, 68, 68, 0.6)', background: 'none', border: 'none', cursor: 'pointer' }}><Trash2 size={18} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
                {deletingId === f.faculty_id && (
                  <tr style={{ borderBottom: '1px solid var(--border-glass)' }}>
                    <td colSpan="4" style={{ padding: '0 20px 20px 20px' }}>
                       <div style={{ padding: '12px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         <p style={{ fontSize: '13px', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                           <AlertCircle size={14} /> Are you sure you want to delete this faculty member?
                         </p>
                         <div style={{ display: 'flex', gap: '8px' }}>
                           <button onClick={() => confirmDelete(f.faculty_id)} style={{ padding: '6px 16px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}>Yes, Delete</button>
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

export default Faculty;
