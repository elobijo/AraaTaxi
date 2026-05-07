import { useEffect, useState, useRef, createContext, useContext } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView, Switch, ActivityIndicator, TextInput, Modal } from 'react-native'
import * as Location from 'expo-location'
import * as TaskManager from 'expo-task-manager'
import { StatusBar } from 'expo-status-bar'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import axios from 'axios'
import { WebView } from 'react-native-webview'

// ── API ─────────────────────────────────────────────────────────────────
const API_URL = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:8000/api/v1'
const api = axios.create({ baseURL: API_URL, timeout: 20000 })
api.interceptors.request.use(async (c) => {
  const t = await AsyncStorage.getItem('token')
  if (t) c.headers.Authorization = `Bearer ${t}`
  return c
})

// ── Background location task — keeps pinging server while driver is online ──
const LOCATION_TASK = 'araataxi-driver-location'
TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return
  const { locations } = data
  const last = locations?.[locations.length - 1]
  if (!last) return
  try {
    await api.post('/rides/driver/location', {
      lat: last.coords.latitude, lon: last.coords.longitude,
      heading: last.coords.heading, speed_kmh: (last.coords.speed || 0) * 3.6,
    })
  } catch {}
})

// ── Auth context ────────────────────────────────────────────────────────
const AuthCtx = createContext(null)

function AuthProvider({ children }) {
  const [token, setToken] = useState(null)
  const [user, setUser] = useState(null)
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => { (async () => {
    const t = await AsyncStorage.getItem('token')
    const u = await AsyncStorage.getItem('user')
    if (t) setToken(t)
    if (u) setUser(JSON.parse(u))
    setHydrated(true)
  })() }, [])
  const signIn = async (t, u) => { setToken(t); setUser(u); await AsyncStorage.setItem('token', t); await AsyncStorage.setItem('user', JSON.stringify(u)) }
  const signOut = async () => { setToken(null); setUser(null); await AsyncStorage.multiRemove(['token', 'user']) }
  return <AuthCtx.Provider value={{ token, user, hydrated, signIn, signOut }}>{children}</AuthCtx.Provider>
}

// ── Login ───────────────────────────────────────────────────────────────
function Login() {
  const { signIn } = useContext(AuthCtx)
  const [phone, setPhone] = useState('+211')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('phone')
  const [busy, setBusy] = useState(false)

  const sendOtp = async () => {
    setBusy(true)
    try {
      const r = await api.post('/auth/otp/request', { phone })
      Alert.alert('OTP', `Dev code: ${r.data.debug_code_dev_only}`)
      setStep('code')
    } catch (e) { Alert.alert('Error', String(e?.response?.data?.detail || e.message)) }
    setBusy(false)
  }
  const verify = async () => {
    setBusy(true)
    try {
      const { data } = await api.post('/auth/otp/verify', { phone, code })
      await signIn(data.access_token, { id: data.user_id, role: data.role, phone })
    } catch (e) { Alert.alert('Error', String(e?.response?.data?.detail || e.message)) }
    setBusy(false)
  }
  return (
    <View style={s.loginC}>
      <Text style={{ fontSize: 56, textAlign: 'center' }}>🚖</Text>
      <Text style={s.loginH}>AraaTaxi Driver</Text>
      <Text style={s.loginSub}>Sign in to start earning · 🇸🇸 Juba</Text>
      {step === 'phone' ? (
        <>
          <TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+211 …" />
          <TouchableOpacity style={s.btn} onPress={sendOtp} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnT}>Send code</Text>}
          </TouchableOpacity>
        </>
      ) : (
        <>
          <TextInput style={s.input} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="••••••" />
          <TouchableOpacity style={s.btn} onPress={verify} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnT}>Verify</Text>}
          </TouchableOpacity>
        </>
      )}
    </View>
  )
}

// ── Main driver dashboard ───────────────────────────────────────────────
function DriverHome() {
  const { user, signOut } = useContext(AuthCtx)
  const [online, setOnline] = useState(false)
  const [coords, setCoords] = useState({ lat: 4.8517, lon: 31.5825 })
  const [offer, setOffer] = useState(null)        // current ride offer
  const [activeRide, setActiveRide] = useState(null) // accepted/in-progress ride
  const [stats, setStats] = useState({ earnings_today: 0, trips_today: 0 })
  const wsRef = useRef(null)

  // Connect WebSocket when online
  useEffect(() => {
    if (!online) { wsRef.current?.close(); return }
    ;(async () => {
      const token = await AsyncStorage.getItem('token')
      const wsUrl = API_URL.replace(/^http/, 'ws').replace('/api/v1', '') + `/ws/driver?token=${token}`
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data)
          if (d.event === 'ride_offer' || d.event === 'emergency_dispatch') {
            setOffer(d)
          }
        } catch {}
      }
    })()
    return () => wsRef.current?.close()
  }, [online])

  const goOnline = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync()
    if (status !== 'granted') return Alert.alert('Permission denied')
    const bg = await Location.requestBackgroundPermissionsAsync()
    if (bg.status !== 'granted') Alert.alert('Note', 'Background location is recommended so you keep getting offers when the app is minimized.')

    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 5000, distanceInterval: 25,
      foregroundService: {
        notificationTitle: 'AraaTaxi Driver — Online',
        notificationBody: 'Waiting for ride offers',
        notificationColor: '#f97316',
      },
    })
    const loc = await Location.getCurrentPositionAsync({})
    setCoords({ lat: loc.coords.latitude, lon: loc.coords.longitude })
    setOnline(true)
  }
  const goOffline = async () => {
    try { await Location.stopLocationUpdatesAsync(LOCATION_TASK) } catch {}
    setOnline(false)
  }

  const accept = async () => {
    try {
      const { data } = await api.post(`/rides/${offer.ride_id}/accept`)
      setActiveRide(data); setOffer(null)
    } catch (e) { Alert.alert('Could not accept', String(e?.response?.data?.detail || e.message)) }
  }
  const decline = () => setOffer(null)

  const arriveAtPickup = async () => { const { data } = await api.post(`/rides/${activeRide.id}/arrived`); setActiveRide(data) }
  const startTrip = async () => { const { data } = await api.post(`/rides/${activeRide.id}/start`); setActiveRide(data) }
  const completeTrip = async () => {
    try {
      const { data } = await api.post(`/rides/${activeRide.id}/complete`)
      setStats(s => ({ earnings_today: s.earnings_today + data.total_fare, trips_today: s.trips_today + 1 }))
      setActiveRide(null)
      Alert.alert('Trip completed', `Collected SSP ${data.total_fare.toLocaleString()} (${data.payment_method})`)
    } catch (e) { Alert.alert('Error', String(e?.response?.data?.detail || e.message)) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0f172a' }}>
      <View style={{ height: '40%' }}>
        <DriverMap center={coords} polyline={activeRide?.route_polyline} />
      </View>

      <ScrollView style={s.panel}>
        <View style={s.headerRow}>
          <View>
            <Text style={s.greet}>{online ? '🟢 Online' : '⚫ Offline'}</Text>
            <Text style={s.greetSub}>{user?.phone}</Text>
          </View>
          <Switch value={online} onValueChange={v => v ? goOnline() : goOffline()}
            trackColor={{ true: '#16a34a' }} />
        </View>

        <View style={s.statsRow}>
          <View style={s.statCard}><Text style={s.statN}>SSP {stats.earnings_today.toLocaleString()}</Text><Text style={s.statL}>Earnings today</Text></View>
          <View style={s.statCard}><Text style={s.statN}>{stats.trips_today}</Text><Text style={s.statL}>Trips today</Text></View>
        </View>

        {activeRide ? (
          <View style={s.activeCard}>
            <Text style={s.activeT}>{activeRide.is_emergency ? '🚑 EMERGENCY DISPATCH' : '🚖 Active trip'}</Text>
            <Text style={s.activeStatus}>Status: {activeRide.status.replace('_', ' ')}</Text>
            <Text style={s.activeLine}>📍 {activeRide.pickup_address}</Text>
            <Text style={s.activeLine}>🎯 {activeRide.dropoff_address}</Text>
            <Text style={s.activeFare}>SSP {activeRide.total_fare.toLocaleString()}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {activeRide.status === 'assigned' && <TouchableOpacity style={s.btnFlex} onPress={arriveAtPickup}><Text style={s.btnT}>Arrived at pickup</Text></TouchableOpacity>}
              {activeRide.status === 'arrived' && <TouchableOpacity style={s.btnFlex} onPress={startTrip}><Text style={s.btnT}>Start trip</Text></TouchableOpacity>}
              {activeRide.status === 'in_progress' && <TouchableOpacity style={[s.btnFlex, { backgroundColor: '#16a34a' }]} onPress={completeTrip}><Text style={s.btnT}>Complete trip</Text></TouchableOpacity>}
            </View>
          </View>
        ) : online && (
          <View style={s.waitCard}>
            <ActivityIndicator color="#f97316" />
            <Text style={s.waitT}>Waiting for ride offers…</Text>
            <Text style={s.waitS}>You'll receive trip & ambulance dispatches in real time</Text>
          </View>
        )}

        <TouchableOpacity onPress={signOut} style={s.signOut}><Text style={{ color: '#94a3b8' }}>Sign out</Text></TouchableOpacity>
      </ScrollView>

      {/* Offer modal */}
      <Modal visible={!!offer} transparent animationType="slide">
        <View style={s.modalBg}>
          <View style={[s.modal, offer?.event === 'emergency_dispatch' && { borderColor: '#dc2626', borderWidth: 4 }]}>
            <Text style={s.modalT}>
              {offer?.event === 'emergency_dispatch' ? `🚨 ${offer.priority?.toUpperCase()} EMERGENCY` : '🚖 New ride offer'}
            </Text>
            {offer?.condition && <Text style={s.modalCond}>Condition: {offer.condition}</Text>}
            <Text style={s.modalLine}>📍 Pickup: {offer?.pickup?.addr}</Text>
            {offer?.pickup?.landmark && <Text style={s.modalLine}>🪧 Landmark: {offer.pickup.landmark}</Text>}
            <Text style={s.modalLine}>🎯 Drop-off: {offer?.dropoff?.addr || offer?.destination?.name}</Text>
            <Text style={s.modalLine}>📏 {offer?.distance_km?.toFixed?.(1)} km</Text>
            <Text style={s.modalFare}>SSP {offer?.fare?.toLocaleString?.() || ''}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
              <TouchableOpacity style={[s.btnFlex, { backgroundColor: '#475569' }]} onPress={decline}><Text style={s.btnT}>Decline</Text></TouchableOpacity>
              <TouchableOpacity style={[s.btnFlex, { backgroundColor: offer?.event === 'emergency_dispatch' ? '#dc2626' : '#16a34a' }]} onPress={accept}><Text style={s.btnT}>Accept</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

function DriverMap({ center, polyline }) {
  const html = `<!doctype html><html><head>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/@mapbox/polyline@1.1.1/src/polyline.js"></script>
<style>html,body,#map{height:100%;margin:0}</style></head>
<body><div id="map"></div><script>
var m=L.map('map',{zoomControl:false,attributionControl:false}).setView([${center.lat},${center.lon}],14);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(m);
L.marker([${center.lat},${center.lon}]).addTo(m);
var p=${polyline ? `'${polyline}'` : 'null'};
if(p && window.polyline){var c=window.polyline.decode(p);L.polyline(c,{color:'#f97316',weight:5}).addTo(m).addTo(m);m.fitBounds(L.polyline(c).getBounds(),{padding:[20,20]})}
</script></body></html>`
  return <WebView originWhitelist={['*']} source={{ html }} style={{ flex: 1 }} />
}

function Root() {
  const { token, hydrated } = useContext(AuthCtx)
  if (!hydrated) return null
  return token ? <DriverHome /> : <Login />
}

export default function App() {
  return (<AuthProvider><StatusBar style="light" /><Root /></AuthProvider>)
}

const s = StyleSheet.create({
  loginC: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#0f172a' },
  loginH: { fontSize: 32, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginTop: 12 },
  loginSub: { color: '#94a3b8', textAlign: 'center', marginBottom: 32 },
  input: { backgroundColor: '#1e293b', color: '#fff', borderRadius: 10, padding: 14, fontSize: 16, marginBottom: 12 },
  btn: { backgroundColor: '#f97316', padding: 14, borderRadius: 12 },
  btnT: { color: '#fff', textAlign: 'center', fontWeight: '600' },
  btnFlex: { flex: 1, backgroundColor: '#f97316', padding: 14, borderRadius: 12 },
  panel: { flex: 1, backgroundColor: '#0f172a', padding: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greet: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  greetSub: { color: '#94a3b8', fontSize: 12 },
  statsRow: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, backgroundColor: '#1e293b', padding: 14, borderRadius: 12 },
  statN: { color: '#f97316', fontSize: 20, fontWeight: 'bold' },
  statL: { color: '#94a3b8', fontSize: 11, marginTop: 4 },
  activeCard: { backgroundColor: '#1e293b', padding: 16, borderRadius: 12, marginTop: 16, borderLeftWidth: 4, borderLeftColor: '#f97316' },
  activeT: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  activeStatus: { color: '#f97316', marginVertical: 6, textTransform: 'capitalize' },
  activeLine: { color: '#cbd5e1', marginVertical: 2 },
  activeFare: { color: '#fff', fontSize: 24, fontWeight: 'bold', marginTop: 8 },
  waitCard: { padding: 24, alignItems: 'center', backgroundColor: '#1e293b', borderRadius: 12, marginTop: 16 },
  waitT: { color: '#fff', fontSize: 16, marginTop: 12 },
  waitS: { color: '#94a3b8', fontSize: 12, marginTop: 4, textAlign: 'center' },
  signOut: { padding: 16, alignItems: 'center', marginTop: 16 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modal: { backgroundColor: '#fff', padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalT: { fontSize: 22, fontWeight: 'bold', color: '#0f172a' },
  modalCond: { color: '#dc2626', fontWeight: '600', marginVertical: 4 },
  modalLine: { color: '#475569', marginVertical: 3 },
  modalFare: { fontSize: 26, fontWeight: 'bold', color: '#0f172a', marginTop: 8 },
})
