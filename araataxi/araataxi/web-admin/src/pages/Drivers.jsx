import { useEffect, useState } from 'react'
import { api } from '../api'

export default function Drivers() {
  const [drivers, setDrivers] = useState([])
  const [filter, setFilter] = useState('all')

  const load = () => api.get('/admin/drivers').then(r => setDrivers(r.data || [])).catch(() => {})
  useEffect(() => { load() }, [])

  const approve = async (id) => { await api.post(`/admin/drivers/${id}/approve`); load() }

  const list = drivers.filter(d => {
    if (filter === 'pending') return !d.is_approved
    if (filter === 'ambulance') return String(d.type || '').includes('ambulance')
    if (filter === 'online') return d.status === 'online'
    return true
  })

  return (
    <div className="p-8 space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-araa-ink">Drivers & Fleet</h1>
        <p className="text-slate-500 mt-1">Approve onboarding · monitor status · manage vehicles</p>
      </header>
      <div className="flex gap-2">
        {['all', 'online', 'pending', 'ambulance'].map(k => (
          <button key={k} onClick={() => setFilter(k)}
            className={`px-3 py-1.5 rounded-lg text-sm capitalize ${filter === k ? 'bg-araa-500 text-white' : 'bg-white border border-slate-300 text-slate-700'}`}>
            {k}
          </button>
        ))}
      </div>
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left p-3">Driver</th>
              <th className="text-left p-3">Phone</th>
              <th className="text-left p-3">Vehicle</th>
              <th className="text-left p-3">Plate</th>
              <th className="text-left p-3">Rating</th>
              <th className="text-left p-3">Trips</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.map(d => (
              <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="p-3 font-medium text-araa-ink">{d.full_name}</td>
                <td className="p-3 font-mono text-xs">{d.phone}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded text-xs ${String(d.type || '').includes('ambulance') ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                    {d.type || '—'}
                  </span>
                </td>
                <td className="p-3 font-mono text-xs">{d.plate_number || '—'}</td>
                <td className="p-3">⭐ {d.rating?.toFixed?.(1) || '—'}</td>
                <td className="p-3">{d.total_trips || 0}</td>
                <td className="p-3"><span className={`px-2 py-0.5 rounded text-xs ${d.status === 'online' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>{d.status}</span></td>
                <td className="p-3">
                  {d.is_approved
                    ? <span className="text-green-600 text-xs">✓ Approved</span>
                    : <button onClick={() => approve(d.id)} className="text-araa-600 text-xs font-medium hover:underline">Approve</button>}
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan="8" className="p-8 text-center text-slate-400">No drivers yet — onboard your first driver via the mobile app.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
