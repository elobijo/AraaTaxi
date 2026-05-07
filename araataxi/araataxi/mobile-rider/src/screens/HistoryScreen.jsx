import { useEffect, useState } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { api } from '../api'

const TYPE_EMOJI = { taxi: '🚖', boda: '🛵', xl: '🚐', ambulance: '🚑' }

export default function HistoryScreen() {
  const [rides, setRides] = useState([])
  useEffect(() => { api.get('/rides/me').then(r => setRides(r.data || [])).catch(() => {}) }, [])

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <FlatList
        data={rides}
        keyExtractor={r => String(r.id)}
        ListEmptyComponent={<Text style={styles.empty}>No rides yet — your trips will appear here.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.emoji}>{TYPE_EMOJI[item.type] || '🚖'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.dropoff_address}</Text>
                <Text style={styles.sub}>{new Date(item.requested_at).toLocaleString()}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.fare}>SSP {item.total_fare?.toLocaleString?.() || 0}</Text>
                <Text style={[styles.badge, statusColor(item.status)]}>{item.status.replace('_', ' ')}</Text>
              </View>
            </View>
          </View>
        )}
      />
    </View>
  )
}

const statusColor = (s) => {
  if (s === 'completed') return { color: '#16a34a' }
  if (s.startsWith('cancelled')) return { color: '#dc2626' }
  return { color: '#f97316' }
}

const styles = StyleSheet.create({
  card: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  row: { flexDirection: 'row', alignItems: 'center' },
  emoji: { fontSize: 32, marginRight: 12 },
  title: { fontWeight: '600', color: '#0f172a' },
  sub: { color: '#64748b', fontSize: 12, marginTop: 2 },
  fare: { fontWeight: 'bold', color: '#0f172a' },
  badge: { fontSize: 11, marginTop: 2, textTransform: 'capitalize' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 64 },
})
