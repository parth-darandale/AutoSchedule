import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom';
import { Home, Users, DoorOpen, Calendar, Layers, Play, CheckCircle, Loader2, AlertCircle } from 'lucide-react';
import axios from 'axios';

// Pages
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Faculty = React.lazy(() => import('./pages/Faculty'));
const Rooms = React.lazy(() => import('./pages/Rooms'));
const Allocations = React.lazy(() => import('./pages/Allocations'));
const Timetable = React.lazy(() => import('./pages/Timetable'));

const API_BASE = 'http://localhost:5000/api';

function App() {
  const [runningSolver, setRunningSolver] = useState(false);
  const [confirmingRun, setConfirmingRun] = useState(false);

  const handleRunSolver = async () => {
    if (!confirmingRun) {
      setConfirmingRun(true);
      setTimeout(() => setConfirmingRun(false), 5000);
      return;
    }

    setConfirmingRun(false);
    setRunningSolver(true);
    try {
      const res = await axios.post(`${API_BASE}/scheduler/run`);
      alert(`Success: ${res.data.message}`);
      window.location.reload(); // Refresh to update all stats
    } catch (err) {
      console.error(err);
      alert("Solver failed. Check console.");
    } finally {
      setRunningSolver(false);
    }
  };

  return (
    <Router>
      <div className="app-container">
        {/* Navbar */}
        <nav className="navbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ 
              width: '40px', 
              height: '40px', 
              background: 'linear-gradient(135deg, #8b5cf6, #d946ef)', 
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Calendar size={24} color="white" />
            </div>
            <h2 style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>Auto<span style={{ color: '#8b5cf6' }}>Schedule</span></h2>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: 'rgba(255,255,255,0.05)', borderRadius: '20px' }}>
              <CheckCircle size={16} color="#10b981" />
              <span style={{ fontSize: '14px', fontWeight: '500' }}>System Ready</span>
            </div>
          </div>
        </nav>

        {/* Sidebar */}
        <aside className="sidebar">
          <NavLink to="/" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
            <Home size={20} />
            <span>Dashboard</span>
          </NavLink>
          <NavLink to="/faculty" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
            <Users size={20} />
            <span>Faculty</span>
          </NavLink>
          <NavLink to="/rooms" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
            <DoorOpen size={20} />
            <span>Rooms</span>
          </NavLink>
          <NavLink to="/allocations" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
            <Layers size={20} />
            <span>Allocations</span>
          </NavLink>
          <NavLink to="/timetable" className={({isActive}) => `nav-item ${isActive ? 'active' : ''}`}>
            <Calendar size={20} />
            <span>Timetable</span>
          </NavLink>
          
          <div style={{ position: 'absolute', bottom: '20px', left: '20px', right: '20px' }}>
             <button 
               className="premium-btn" 
               style={{ 
                 width: '100%', 
                 justifyContent: 'center', 
                 opacity: runningSolver ? 0.7 : 1,
                 background: confirmingRun ? '#ef4444' : ''
               }} 
               onClick={handleRunSolver}
               disabled={runningSolver}
             >
               {runningSolver ? <Loader2 className="animate-spin" size={18} /> : (confirmingRun ? <AlertCircle size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />)}
               {runningSolver ? 'Running...' : (confirmingRun ? 'Sure?' : 'Run Solver')}
             </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="main-content">
          <React.Suspense fallback={<div style={{ padding: '20px' }}>Loading page...</div>}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/faculty" element={<Faculty />} />
              <Route path="/rooms" element={<Rooms />} />
              <Route path="/allocations" element={<Allocations />} />
              <Route path="/timetable" element={<Timetable />} />
            </Routes>
          </React.Suspense>
        </main>
      </div>
    </Router>
  );
}

export default App;
