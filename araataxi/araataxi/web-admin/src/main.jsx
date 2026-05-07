import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom'
import './index.css'
import Dashboard from './pages/Dashboard'
import LiveMap from './pages/LiveMap'
import Drivers from './pages/Drivers'
import Hospitals from './pages/Hospitals'
import Emergencies from './pages/Emergencies'
import Login from './pages/Login'
import { useAuth } from './store/auth'

function Shell({ children }) {
  const { token, logout, user } = useAuth()
  if (!token) return <Navigate to="/login" />
  const link = ({ isActive }) =>
    `block px-4 py-2 rounded-lg text-sm transition ${isActive ? 'bg-araa-500 text-white' : 'text-slate-700 hover:bg-araa-100'}`
  return (
    <div className="min-h-screen flex">
      <aside className="w-64 bg-white border-r border-slate-200 p-4 flex flex-col">
        <div className="flex items-center gap-2 mb-6 px-2">
          <div className="w-10 h-10 rounded-xl bg-araa-500 grid place-items-center text-white font-bold text-lg">A</div>
          <div>
            <div className="font-bold text-araa-ink">AraaTaxi</div>
            <div className="text-xs text-slate-500">Operations · 🇸🇸 Juba</div>
          </div>
        </div>
        <nav className="space-y-1 flex-1">
          <NavLink to="/" end className={link}>📊 Dashboard</NavLink>
          <NavLink to="/live" className={link}>🗺️ Live Map</NavLink>
          <NavLink to="/emergencies" className={link}>🚨 Emergencies</NavLink>
          <NavLink to="/drivers" className={link}>🚖 Drivers & Fleet</NavLink>
          <NavLink to="/hospitals" className={link}>🏥 Hospitals</NavLink>
        </nav>
        <div className="border-t pt-3 text-xs text-slate-500">
          <div className="font-medium text-slate-700">{user?.name || 'Operator'}</div>
          <button onClick={logout} className="mt-2 text-araa-600 hover:underline">Sign out</button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Shell><Dashboard /></Shell>} />
      <Route path="/live" element={<Shell><LiveMap /></Shell>} />
      <Route path="/drivers" element={<Shell><Drivers /></Shell>} />
      <Route path="/hospitals" element={<Shell><Hospitals /></Shell>} />
      <Route path="/emergencies" element={<Shell><Emergencies /></Shell>} />
    </Routes>
  </BrowserRouter>
)
