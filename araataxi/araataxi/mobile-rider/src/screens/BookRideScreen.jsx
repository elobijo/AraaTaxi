import { useEffect, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView } from 'react-native'
import * as Location from 'expo-location'
import { api } from '../api'
import OSMMap from '../components/OSMMap'

export default function BookRideScreen({ route, navigation }) {
  const rideType = route.params?.type || 'taxi'
  const [pickup, setPickup] = useState(null)
  const [pickupAddr, setPickupAddr] = useState('Current location')
  const [destQuery, setDestQuery] = useState('')
  const [dest, setDest] = useState(null)
  const [destAddr, setDestAddr] = useState('')
  const [results, setResults] = useState([])
  const [quote, setQuote] = useState(null)
  const [loading, setLoading] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('cash')

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({})
        setPickup({ lat: loc.coords.latitude, lon: loc.coords.longitude })
      } else {
        setPickup({ lat: 4.8517, lon: 31.5825 })
      }
    })()
  }, [])

  const search = async () => {
    if (destQuery.length < 3) return
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=ss&limit=5&q=${encodeURIComponent(destQuery)}`)
      const data = await r.json()
      setResults(data.map(d => ({ display: d.display_name, lat: parseFloat(d.lat), lon: parseFloat(d.lon) })))
    } catch (e) { /* ignore */ }
  }

  const pick = (r) => {
    setDest({ lat: r.lat, lon: r.lon }); setDestAddr(r.display); setResults([]); setDestQuery(r.display.split(',')[0])
  }

  const getQuote = async () => {
    if (!pickup || !dest) return Alert.alert('Pick a destination first')
    setLoading(true)
    try {
      const { data } = await api.post('/rides/quote', { pickup, dropoff: dest, ride_type: rideType })
      setQuote(data)
    } catch (e) { Alert.alert('Quote failed', String(e?.response?.data?.detail || e.message)) }
    setLoading(false)
  }

  const book = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/rides/request', {
        pickup, pickup_address: pickupAddr,
        dropoff: dest, dropoff_address: destAddr,
        ride_type: rideType, payment_method: paymentMethod,
      })
      navigation.replace('RideStatus', { rideId: data.id })
    } catch (e) { Alert.alert('Booking failed', String(e?.response?.data?.detail || e.message)) }
    setLoading(false)
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ height: 200 }}>
        {pickup && <OSMMap center={pickup}
          markers={[
            { ...pickup, label: 'Pickup' },
            ...(dest ? [{ ...dest, label: 'Drop-off' }] : []),
          ]}
          polyline={quote?.polyline} />}
      </View>

      <View style={styles.body}>
        <Text style={styles.h}>📍 {pickupAddr}</Text>
        <Text style={styles.lab}>Where to?</Text>
        <TextInput style={styles.input} placeholder="Search address, place or landmark"
          value={destQuery} onChangeText={t => { setDestQuery(t); search() }} />
        {results.map((r, i) => (
          <TouchableOpacity key={i} style={styles.result} onPress={() => pick(r)}>
            <Text numberOfLines={2}>{r.display}</Text>
          </TouchableOpacity>
        ))}

        {dest && !quote && (
          <TouchableOpacity style={styles.btn} onPress={getQuote} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnT}>Get fare estimate</Text>}
          </TouchableOpacity>
        )}

        {quote && (
          <View style={styles.quote}>
            <Text style={styles.h2}>Fare estimate</Text>
            <Row k="Distance" v={`${quote.distance_km.toFixed(1)} km`} />
            <Row k="ETA" v={`${Math.round(quote.duration_min)} min`} />
            <Row k="Base fare" v={`SSP ${quote.base_fare.toLocaleString()}`} />
            <Row k="Distance" v={`SSP ${quote.distance_fare.toLocaleString()}`} />
            <Row k="Time" v={`SSP ${quote.time_fare.toLocaleString()}`} />
            <View style={styles.divider} />
            <Row k="Total" v={`SSP ${quote.total.toLocaleString()}`} bold />

            <Text style={[styles.lab, { marginTop: 16 }]}>Payment method</Text>
            <View style={styles.payRow}>
              {[
                { k: 'cash', l: '💵 Cash' },
                { k: 'mtn_momo', l: '📱 MTN MoMo' },
                { k: 'zain_cash', l: '🟢 Zain Cash' },
                { k: 'stripe', l: '💳 Card' },
              ].map(p => (
                <TouchableOpacity key={p.k} onPress={() => setPaymentMethod(p.k)}
                  style={[styles.payChip, paymentMethod === p.k && styles.payChipOn]}>
                  <Text style={paymentMethod === p.k ? { color: '#fff' } : { color: '#0f172a' }}>{p.l}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={[styles.btn, { marginTop: 16 }]} onPress={book} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnT}>Confirm {rideType.toUpperCase()} ride</Text>}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  )
}

const Row = ({ k, v, bold }) => (
  <View style={styles.row}>
    <Text style={bold ? { fontWeight: 'bold', fontSize: 16 } : { color: '#64748b' }}>{k}</Text>
    <Text style={bold ? { fontWeight: 'bold', fontSize: 16 } : { color: '#0f172a' }}>{v}</Text>
  </View>
)

const styles = StyleSheet.create({
  body: { padding: 16 },
  h: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  h2: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', marginBottom: 8 },
  lab: { color: '#334155', marginTop: 12, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12 },
  result: { padding: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  btn: { backgroundColor: '#f97316', padding: 14, borderRadius: 12, marginTop: 16 },
  btnT: { color: '#fff', textAlign: 'center', fontWeight: '600' },
  quote: { marginTop: 16, padding: 16, backgroundColor: '#f8fafc', borderRadius: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 4 },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 8 },
  payRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  payChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#cbd5e1' },
  payChipOn: { backgroundColor: '#f97316', borderColor: '#f97316' },
})
