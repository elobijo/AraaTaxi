import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../store/auth'

export default function Login() {
  const [phone, setPhone] = useState('+211921000000')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const setAuth = useAuth(s => s.setAuth)
  const nav = useNavigate()

  const submit = async (e) => {
    e.preventDefault(); setErr('')
    try {
      const { data } = await api.post('/auth/login', { phone, password })
      setAuth(data.access_token, { id: data.user_id, name: 'Operator' }, data.role)
      nav('/')
    } catch (e) { setErr(e?.response?.data?.detail || 'Login failed') }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-araa-500 via-orange-400 to-yellow-300 p-6">
      <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-araa-500 grid place-items-center text-white font-bold text-2xl">A</div>
          <div>
            <h1 className="text-2xl font-bold text-araa-ink">AraaTaxi</h1>
            <p className="text-sm text-slate-500">Operations Portal · 🇸🇸 South Sudan</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Phone</label>
            <input className="input" value={phone} onChange={e => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700">Password</label>
            <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          {err && <div className="text-emergency-500 text-sm">{err}</div>}
          <button className="btn-primary w-full">Sign in</button>
        </form>
        <p className="mt-4 text-xs text-center text-slate-500">
          Built on FastAPI · OpenStreetMap · OSRM. Open-source, ready for Africa.
        </p>
      </div>
    </div>
  )
}
