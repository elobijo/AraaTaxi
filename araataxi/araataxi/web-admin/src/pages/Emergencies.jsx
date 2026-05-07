import { useEffect, useState } from 'react'
import { useAuth } from '../store/auth'

const PRIORITY_COLOR = {
  p1_critical: 'bg-red-100 border-red-500 text-red-800',
  p2_urgent:   'bg-orange-100 border-orange-500 text-orange-800',
  p3_routine:  'bg-yellow-100 border-yellow-500 text-yellow-800',
  p4_non_emergency: 'bg-slate-100 border-slate-400 text-slate-700',
}

export default function Emergencies() {
  const { token } = useAuth()
  const [events, setEvents] = useState([])

  useEffect(() => {
    if (!token) return
    // Operators subscribe to a hospital ER channel; for the operator-wide feed
    // we listen on hospital_id=0 (operations console).
    const ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/hospital/0?token=${token}`)
    ws.onmessage = (msg) => {
      try { setEvents(e => [{ ts: new Date(), data: JSON.parse(msg.data) }, ...e].slice(0, 100)) }
      catch { /* ignore */ }
    }
    return () => ws.close()
  }, [token])

  return (
    <div className="p-8 space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-araa-ink">🚨 Emergency Console</h1>
        <p className="text-slate-500 mt-1">Live ambulance dispatches · triage feed · hospital ETAs</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-araa-ink mb-3">📋 Triage protocol — quick reference</h3>
          <table className="w-full text-sm">
            <thead><tr className="text-slate-500 text-left"><th>Priority</th><th>Response</th><th>Vehicle</th></tr></thead>
            <tbody>
              <tr className="border-t"><td className="py-2"><span className="px-2 py-0.5 rounded bg-red-100 text-red-800">P1 Critical</span></td><td>≤ 8 min</td><td>ALS ambulance</td></tr>
              <tr className="border-t"><td className="py-2"><span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800">P2 Urgent</span></td><td>≤ 15 min</td><td>BLS ambulance</td></tr>
              <tr className="border-t"><td className="py-2"><span className="px-2 py-0.5 rounded bg-yellow-100 text-yellow-800">P3 Routine</span></td><td>≤ 30 min</td><td>BLS / non-emergency transport</td></tr>
              <tr className="border-t"><td className="py-2"><span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">P4 Non-emerg</span></td><td>Scheduled</td><td>Standard transport</td></tr>
            </tbody>
          </table>
          <p className="text-xs text-slate-500 mt-3">Auto-triage rules in <code>app/services/triage.py</code> · always escalate to a clinician on the medical hotline if uncertain.</p>
        </div>

        <div className="card">
          <h3 className="font-semibold text-araa-ink mb-3">📡 Live dispatch feed</h3>
          <div className="space-y-2 max-h-96 overflow-auto">
            {events.length === 0 && (
              <div className="text-sm text-slate-400">Waiting for emergency events… (events appear live as ambulances are dispatched)</div>
            )}
            {events.map((e, i) => {
              const p = e.data.priority || 'p2_urgent'
              return (
                <div key={i} className={`border-l-4 rounded p-3 ${PRIORITY_COLOR[p]}`}>
                  <div className="flex justify-between text-xs">
                    <b className="uppercase">{p.replace('_', ' ')}</b>
                    <span>{e.ts.toLocaleTimeString()}</span>
                  </div>
                  <div className="text-sm mt-1">
                    {e.data.event === 'incoming_patient' ? '🚑 Incoming patient' : e.data.event}
                    {e.data.condition && <span className="ml-2">· {e.data.condition}</span>}
                    {e.data.eta_min && <span className="ml-2">· ETA {Math.round(e.data.eta_min)} min</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="card bg-gradient-to-br from-emergency-500 to-red-700 text-white">
        <h3 className="text-xl font-bold mb-2">🆘 Emergency hotline (24/7)</h3>
        <p className="text-3xl font-mono">+211 911</p>
        <p className="text-sm opacity-90 mt-1">Free from any AraaTaxi number · staffed by trained EMD dispatchers</p>
      </div>
    </div>
  )
}
