import { useEffect, useState } from 'react'
import { api } from '../api'

export default function Hospitals() {
  const [hospitals, setHospitals] = useState([])
  const [msg, setMsg] = useState('')

  const load = () => api.get('/emergency/hospitals').then(r => setHospitals(r.data || [])).catch(() => {})
  useEffect(() => { load() }, [])

  const seed = async () => {
    try { const r = await api.post('/admin/hospitals/seed'); setMsg(`Seeded ${r.data.created} Juba hospitals`); load() }
    catch (e) { setMsg(e?.response?.data?.detail || 'Seed failed') }
  }

  return (
    <div className="p-8 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-araa-ink">Hospital Partners</h1>
          <p className="text-slate-500 mt-1">Hybrid network — partner hospitals + independent ambulance providers + NGO fleet</p>
        </div>
        <button onClick={seed} className="btn-primary">Seed Juba hospitals</button>
      </header>
      {msg && <div className="card text-sm text-araa-700">{msg}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {hospitals.map(h => (
          <div key={h.id} className="card">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-araa-ink">🏥 {h.name}</h3>
                <p className="text-sm text-slate-600">{h.address}</p>
                <p className="text-sm font-mono text-emergency-500 mt-1">☎ {h.phone_emergency}</p>
              </div>
              {h.is_24_7 && <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">24/7</span>}
            </div>
            <div className="flex gap-2 mt-3 flex-wrap">
              {h.has_trauma_center && <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded">🩸 Trauma</span>}
              {h.has_maternity && <span className="text-xs bg-pink-100 text-pink-700 px-2 py-1 rounded">🤰 Maternity</span>}
              {h.has_pediatric && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">🧒 Pediatric</span>}
              {h.has_icu && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">🫀 ICU</span>}
            </div>
          </div>
        ))}
        {!hospitals.length && (
          <div className="md:col-span-2 card text-center text-slate-400">
            No hospitals registered yet — click "Seed Juba hospitals" to load 5 partner facilities.
          </div>
        )}
      </div>
    </div>
  )
}
