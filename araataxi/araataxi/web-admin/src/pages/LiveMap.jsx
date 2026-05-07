import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet'
import L from 'leaflet'
import { useEffect, useState } from 'react'
import { api } from '../api'

// OpenStreetMap tiles — no API key, no cost.
const OSM_TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'

const taxiIcon = new L.DivIcon({
  className: '', html: '<div style="font-size:24px">🚖</div>', iconSize: [28, 28],
})
const ambulanceIcon = new L.DivIcon({
  className: '', html: '<div style="font-size:24px">🚑</div>', iconSize: [28, 28],
})
const hospitalIcon = new L.DivIcon({
  className: '', html: '<div style="font-size:24px">🏥</div>', iconSize: [28, 28],
})

export default function LiveMap() {
  const [drivers, setDrivers] = useState([])
  const [hospitals, setHospitals] = useState([])

  useEffect(() => {
    const load = async () => {
      try {
        const d = await api.get('/admin/drivers')
        setDrivers((d.data || []).filter(x => x.lat && x.lon))
        const h = await api.get('/emergency/hospitals')
        setHospitals(h.data || [])
      } catch { /* sandbox demo */ }
    }
    load()
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="h-screen flex flex-col">
      <div className="p-4 bg-white border-b flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-araa-ink">Live Operations Map · Juba</h1>
          <p className="text-xs text-slate-500">OpenStreetMap · refreshes every 5 seconds</p>
        </div>
        <div className="flex gap-3 text-sm">
          <span>🚖 Taxi: {drivers.filter(d => d.type === 'taxi' || d.type === 'xl').length}</span>
          <span>🛵 Boda: {drivers.filter(d => d.type === 'boda').length}</span>
          <span className="text-emergency-500">🚑 Ambulances: {drivers.filter(d => String(d.type || '').includes('ambulance')).length}</span>
          <span>🏥 Hospitals: {hospitals.length}</span>
        </div>
      </div>
      <div className="flex-1">
        <MapContainer center={[4.8517, 31.5825]} zoom={13} scrollWheelZoom>
          <TileLayer url={OSM_TILE} attribution={ATTRIB} />
          {hospitals.map(h => (
            <Marker key={`h-${h.id}`} position={[h.lat, h.lon]} icon={hospitalIcon}>
              <Popup>
                <b>{h.name}</b><br />
                {h.address}<br />
                ☎ <a href={`tel:${h.phone_emergency}`}>{h.phone_emergency}</a>
                <div className="text-xs mt-1 text-slate-500">
                  {h.has_trauma_center && '🩸 Trauma '}{h.has_maternity && '🤰 Maternity '}
                  {h.has_pediatric && '🧒 Pediatric '}{h.has_icu && '🫀 ICU'}
                </div>
              </Popup>
            </Marker>
          ))}
          {drivers.map(d => {
            const isAmb = String(d.type || '').includes('ambulance')
            return (
              <Marker key={`d-${d.id}`} position={[d.lat, d.lon]} icon={isAmb ? ambulanceIcon : taxiIcon}>
                <Popup>
                  <b>{d.full_name}</b><br />
                  {d.plate_number} · {d.type}<br />
                  ⭐ {d.rating} · {d.total_trips} trips<br />
                  Status: <b>{d.status}</b>
                </Popup>
              </Marker>
            )
          })}
          {/* Demo overlays so the map isn't empty before any drivers connect */}
          {drivers.length === 0 && [
            { lat: 4.8517, lon: 31.5825, name: 'Juba Town' },
            { lat: 4.8425, lon: 31.5907, name: 'Hai Cinema' },
            { lat: 4.8783, lon: 31.5705, name: 'Munuki' },
          ].map((p, i) => (
            <CircleMarker key={i} center={[p.lat, p.lon]} radius={8} pathOptions={{ color: '#f97316' }}>
              <Popup>{p.name} (demo)</Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
    </div>
  )
}
