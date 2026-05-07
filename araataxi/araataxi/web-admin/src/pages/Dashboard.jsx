import { useEffect, useState } from 'react'
import { api } from '../api'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts'

const Stat = ({ label, value, accent = 'araa' }) => (
  <div className="card">
    <div className="stat-label">{label}</div>
    <div className={`stat-num ${accent === 'red' ? 'text-emergency-500' : ''}`}>{value}</div>
  </div>
)

// Demo time-series; in production fetch from /admin/analytics
const trend = Array.from({ length: 7 }, (_, i) => ({
  day: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i],
  rides: Math.round(120 + Math.random() * 80),
  emergencies: Math.round(4 + Math.random() * 8),
}))

export default function Dashboard() {
  const [stats, setStats] = useState({})
  useEffect(() => { api.get('/admin/dashboard').then(r => setStats(r.data)).catch(() => {}) }, [])

  return (
    <div className="p-8 space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-araa-ink">Operations Dashboard</h1>
          <p className="text-slate-500 mt-1">Real-time pulse of AraaTaxi · Juba pilot</p>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Local time</div>
          <div className="font-mono text-araa-ink">{new Date().toLocaleString()}</div>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Online drivers" value={stats.online_now ?? '—'} />
        <Stat label="On trip now" value={stats.on_trip ?? '—'} />
        <Stat label="Rides (24h)" value={stats.rides_24h ?? '—'} />
        <Stat label="Emergencies (24h)" value={stats.emergencies_24h ?? '—'} accent="red" />
        <Stat label="Total drivers" value={stats.total_drivers ?? '—'} />
        <Stat label="Total riders" value={stats.total_riders ?? '—'} />
        <Stat label="Hospital partners" value={stats.hospitals_active ?? '—'} />
        <Stat label="Revenue 24h (SSP)" value={(stats.revenue_24h_ssp ?? 0).toLocaleString()} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-araa-ink mb-3">Rides — last 7 days</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={trend}>
              <XAxis dataKey="day" /><YAxis /><Tooltip />
              <Line type="monotone" dataKey="rides" stroke="#f97316" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3 className="font-semibold text-araa-ink mb-3">Emergency dispatches</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={trend}>
              <XAxis dataKey="day" /><YAxis /><Tooltip /><Legend />
              <Bar dataKey="emergencies" fill="#dc2626" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card bg-gradient-to-r from-araa-500 to-orange-400 text-white">
        <h3 className="text-xl font-bold">🌍 Pan-African expansion roadmap</h3>
        <ol className="mt-3 grid md:grid-cols-4 gap-3 text-sm">
          <li className="bg-white/10 rounded-xl p-3"><b>Q1 2026</b> — Juba pilot · 50 drivers · 5 hospitals</li>
          <li className="bg-white/10 rounded-xl p-3"><b>Q3 2026</b> — Wau & Malakal expansion</li>
          <li className="bg-white/10 rounded-xl p-3"><b>Q1 2027</b> — Kampala (Uganda) cross-border</li>
          <li className="bg-white/10 rounded-xl p-3"><b>Q3 2027</b> — Nairobi (Kenya) launch</li>
        </ol>
      </div>
    </div>
  )
}
