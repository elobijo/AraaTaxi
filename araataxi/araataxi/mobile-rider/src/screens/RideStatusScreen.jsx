import { useEffect, useState, useRef } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { api } from '../api'
import OSMMap from '../components/OSMMap'

const STATUS_LABEL = {
  searching: 'Looking for nearby drivers…',
  assigned: 'Driver is on the way',
  arriving: 'Driver is approaching',
  arrived: 'Driver has arrived',
  in_progress: 'Trip in progress',
  completed: 'Trip completed ✓',
}

export default function RideStatusScreen({ route, navigation }) {
  const { rideId, emergency } = route.params
  const [ride, setRide] = useState(null)
  const [driverLoc, setDriverLoc] = useState(null)
  const wsRef = useRef(null)

  useEffect(() => {
    let active = true
    const fetchRide = async () => {
      try {
        const { data } = await api.get('/rides/me')
        const found = data.find(r => r.id === rideId)
        if (found && active) setRide(found)
      } catch {}
    }
    fetchRide()
    const t = setInterval(fetchRide, 4000)

    // Connect WebSocket for real-time driver location
    ;(async () => {
      const token = await AsyncStorage.getItem('token')
      if (!token) return
      const apiUrl = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:8000/api/v1'
      const wsUrl = apiUrl.replace(/^http/, 'ws').replace('/api/v1', '') + `/ws/rider?token=${token}`
      const ws = new WebSocket(wsUrl)
      wsRef.current = ws
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data)
          if (d.event === 'driver_location' && d.ride_id === rideId) {
            setDriverLoc({ lat: d.lat, lon: d.lon })
          }
          if (d.event === 'ride_completed' && d.ride_id === rideId) {
            Alert.alert('Trip completed', `Total: SSP ${d.fare?.toLocaleString?.() || ''}`)
          }
        } catch {}
      }
    })()

    return () => { active = false; clearInterval(t); wsRef.current?.close() }
  }, [rideId])

  const cancel = async () => {
    try { await api.post(`/rides/${rideId}/cancel`); navigation.goBack() }
    catch (e) { Alert.alert('Cannot cancel', String(e?.response?.data?.detail || e.message)) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ flex: 1 }}>
        {ride && (
          <OSMMap
            center={driverLoc || { lat: 4.8517, lon: 31.5825 }}
            markers={[
              ...(driverLoc ? [{ ...driverLoc, label: emergency ? '🚑 Ambulance' : '🚖 Driver' }] : []),
            ]}
            polyline={ride?.route_polyline}
          />
        )}
      </View>
      <View style={[styles.panel, emergency && { borderColor: '#dc2626', borderTopWidth: 4 }]}>
        <Text style={styles.title}>{emergency ? '🚑 Emergency dispatch' : '🚖 Your ride'}</Text>
        <Text style={styles.status}>{STATUS_LABEL[ride?.status] || 'Connecting…'}</Text>
        <Text style={styles.detail}>From: {ride?.pickup_address}</Text>
        <Text style={styles.detail}>To: {ride?.dropoff_address}</Text>
        {ride?.distance_km && <Text style={styles.detail}>{ride.distance_km.toFixed(1)} km · ~{Math.round(ride.duration_min)} min</Text>}
        {ride?.total_fare > 0 && <Text style={styles.fare}>SSP {ride.total_fare.toLocaleString()}</Text>}

        {ride && !['completed', 'cancelled_by_rider', 'cancelled_by_driver'].includes(ride.status) && (
          <TouchableOpacity style={styles.cancel} onPress={cancel}>
            <Text style={styles.cancelT}>Cancel ride</Text>
          </TouchableOpacity>
        )}
        {ride?.status === 'completed' && (
          <TouchableOpacity style={styles.done} onPress={() => navigation.replace('Home')}>
            <Text style={styles.btnT}>Done</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { padding: 16, backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24 },
  title: { fontSize: 20, fontWeight: 'bold', color: '#0f172a' },
  status: { color: '#f97316', fontSize: 16, fontWeight: '600', marginTop: 6, marginBottom: 12 },
  detail: { color: '#475569', marginVertical: 2 },
  fare: { fontSize: 24, fontWeight: 'bold', color: '#0f172a', marginTop: 8 },
  cancel: { backgroundColor: '#fee2e2', padding: 12, borderRadius: 10, marginTop: 12 },
  cancelT: { color: '#dc2626', textAlign: 'center', fontWeight: '600' },
  done: { backgroundColor: '#f97316', padding: 14, borderRadius: 12, marginTop: 12 },
  btnT: { color: '#fff', textAlign: 'center', fontWeight: '600', fontSize: 16 },
})
