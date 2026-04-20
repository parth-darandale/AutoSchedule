import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Users, DoorOpen, Calendar, Activity } from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';

const Dashboard = () => {
  const [stats, setStats] = useState({
    faculty: 0,
    rooms: 0,
    allocations: 0,
    lastRun: 'Never'
  });
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const [facRes, roomRes, allocRes, solRes] = await Promise.all([
        axios.get(`${API_BASE}/faculty`),
        axios.get(`${API_BASE}/rooms`), // explicitly use /rooms to conform with new routing
        axios.get(`${API_BASE}/allocations`), // explicitly use /allocations
        axios.get(`${API_BASE}/scheduler/latest`)
      ]);

      setStats({
        faculty: facRes.data.length,
        rooms: roomRes.data.length,
        allocations: allocRes.data.length,
        lastRun: solRes.data ? new Date(solRes.data.createdAt).toLocaleString() : 'Never'
      });
    } catch (err) {
      console.error('Error fetching stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="animate-fade-in">
      <header style={{ marginBottom: '40px' }}>
        <h1 style={{ fontSize: '36px', marginBottom: '8px' }}>Dashboard</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Welcome back to AutoSchedule. Here's an overview of your school data.</p>
      </header>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px', marginBottom: '40px' }}>
        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ color: 'var(--accent-primary)', marginBottom: '16px' }}><Users size={28} /></div>
          <h4 style={{ color: 'var(--text-secondary)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Faculty</h4>
          <h2 style={{ fontSize: '32px', marginTop: '4px' }}>{loading ? '...' : stats.faculty}</h2>
        </div>
        
        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ color: '#10b981', marginBottom: '16px' }}><DoorOpen size={28} /></div>
          <h4 style={{ color: 'var(--text-secondary)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Total Rooms</h4>
          <h2 style={{ fontSize: '32px', marginTop: '4px' }}>{loading ? '...' : stats.rooms}</h2>
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ color: '#f59e0b', marginBottom: '16px' }}><Calendar size={28} /></div>
          <h4 style={{ color: 'var(--text-secondary)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Allocations</h4>
          <h2 style={{ fontSize: '32px', marginTop: '4px' }}>{loading ? '...' : stats.allocations}</h2>
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ color: '#ec4899', marginBottom: '16px' }}><Activity size={28} /></div>
          <h4 style={{ color: 'var(--text-secondary)', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>Last Solver Run</h4>
          <h2 style={{ fontSize: '18px', marginTop: '12px', fontWeight: '500' }}>{loading ? '...' : stats.lastRun}</h2>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
