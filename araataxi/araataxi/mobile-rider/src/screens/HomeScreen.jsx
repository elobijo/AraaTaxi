import { useEffect, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native'
import * as Location from 'expo-location'
import { useAuth } from '../auth'
import OSMMap from '../components/OSMMap'

export default function HomeScreen({ navigation }) {
  const { signOut, user } = useAuth()
  const [coords, setCoords] = useState({ lat: 4.8517, lon: 31.5825 }) // Juba center

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') return
      const loc = await Location.getCurrentPositionAsync({})
      setCoords({ lat: loc.coords.latitude, lon: loc.coords.longitude })
    })()
  }, [])

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ height: '45%' }}>
        <OSMMap center={coords} markers={[{ ...coords, label: '📍 You' }]} />
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={{ paddingBottom: 32 }}>
        <Text style={styles.greet}>Hello {user?.phone?.slice(-4) || 'rider'} 👋</Text>
        <Text style={styles.sub}>Where would you like to go today?</Text>

        <View style={styles.tilesRow}>
          <ServiceTile emoji="🚖" title="Taxi" sub="Standard car · 4 seats"
            onPress={() => navigation.navigate('BookRide', { type: 'taxi' })} color="#f97316" />
          <ServiceTile emoji="🛵" title="Boda" sub="Fast & cheap motorbike"
            onPress={() => navigation.navigate('BookRide', { type: 'boda' })} color="#0ea5e9" />
        </View>
        <View style={styles.tilesRow}>
          <ServiceTile emoji="🚐" title="XL" sub="Up to 6 passengers"
            onPress={() => navigation.navigate('BookRide', { type: 'xl' })} color="#8b5cf6" />
          <ServiceTile emoji="🚑" title="Ambulance" sub="24/7 medical dispatch"
            onPress={() => navigation.navigate('Emergency')} color="#dc2626" />
        </View>

        <TouchableOpacity style={styles.emergency} onPress={() => navigation.navigate('Emergency')}>
          <Text style={styles.emergencyT}>🆘  EMERGENCY · Tap for ambulance</Text>
          <Text style={styles.emergencySub}>Free hotline: +211 911</Text>
        </TouchableOpacity>

        <View style={styles.row}>
          <TouchableOpacity style={styles.linkBtn} onPress={() => navigation.navigate('History')}>
            <Text style={styles.linkT}>📜  My trips</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.linkBtn} onPress={signOut}>
            <Text style={styles.linkT}>🚪  Sign out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  )
}

function ServiceTile({ emoji, title, sub, onPress, color }) {
  return (
    <TouchableOpacity style={[styles.tile, { borderColor: color }]} onPress={onPress}>
      <Text style={{ fontSize: 32 }}>{emoji}</Text>
      <Text style={[styles.tileTitle, { color }]}>{title}</Text>
      <Text style={styles.tileSub}>{sub}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  panel: { flex: 1, padding: 16, backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24 },
  greet: { fontSize: 22, fontWeight: 'bold', color: '#0f172a' },
  sub: { color: '#64748b', marginBottom: 16 },
  tilesRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  tile: { flex: 1, borderWidth: 2, borderRadius: 16, padding: 14, alignItems: 'center', backgroundColor: '#fff' },
  tileTitle: { fontWeight: 'bold', fontSize: 16, marginTop: 4 },
  tileSub: { fontSize: 11, color: '#64748b', textAlign: 'center', marginTop: 2 },
  emergency: { backgroundColor: '#dc2626', padding: 18, borderRadius: 16, marginTop: 8, alignItems: 'center' },
  emergencyT: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  emergencySub: { color: '#fee2e2', fontSize: 12, marginTop: 4 },
  row: { flexDirection: 'row', gap: 12, marginTop: 16 },
  linkBtn: { flex: 1, padding: 14, backgroundColor: '#f1f5f9', borderRadius: 12, alignItems: 'center' },
  linkT: { color: '#0f172a', fontWeight: '600' },
})
