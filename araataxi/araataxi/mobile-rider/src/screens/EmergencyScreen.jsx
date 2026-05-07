import { useEffect, useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Switch, Alert, ScrollView, ActivityIndicator } from 'react-native'
import * as Location from 'expo-location'
import { api } from '../api'

const CONDITIONS = [
  { k: 'accident_trauma', l: '🚗 Accident / Trauma' },
  { k: 'cardiac', l: '❤️ Cardiac / Chest pain' },
  { k: 'stroke', l: '🧠 Stroke symptoms' },
  { k: 'obstetric', l: '🤰 Pregnancy / Labor' },
  { k: 'pediatric', l: '🧒 Child emergency' },
  { k: 'respiratory', l: '🫁 Breathing problem' },
  { k: 'gunshot', l: '🩸 Gunshot / Stab wound' },
  { k: 'burn', l: '🔥 Severe burn' },
  { k: 'poisoning', l: '☠️ Poisoning' },
  { k: 'other', l: '🆘 Other emergency' },
]

export default function EmergencyScreen({ navigation }) {
  const [loc, setLoc] = useState(null)
  const [addr, setAddr] = useState('')
  const [landmark, setLandmark] = useState('')
  const [condition, setCondition] = useState('accident_trauma')
  const [consciousness, setConsciousness] = useState('alert')
  const [breathing, setBreathing] = useState('normal')
  const [bleeding, setBleeding] = useState(false)
  const [age, setAge] = useState('')
  const [withPatient, setWithPatient] = useState(true)
  const [requestSubsidy, setRequestSubsidy] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status === 'granted') {
        const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest })
        setLoc({ lat: l.coords.latitude, lon: l.coords.longitude })
        try {
          const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${l.coords.latitude}&lon=${l.coords.longitude}`)
          const d = await r.json()
          setAddr(d.display_name || '')
        } catch {}
      }
    })()
  }, [])

  const dispatch = async () => {
    if (!loc) return Alert.alert('Location required', 'Allow location to dispatch ambulance')
    setSubmitting(true)
    try {
      const { data } = await api.post('/emergency/request', {
        incident_location: loc,
        incident_address: addr || `${loc.lat}, ${loc.lon}`,
        landmark,
        patient_age: age ? parseInt(age, 10) : null,
        is_caller_with_patient: withPatient,
        condition,
        consciousness,
        breathing,
        bleeding,
        request_subsidy: requestSubsidy,
      })
      Alert.alert(
        '🚑 Ambulance dispatched',
        `Priority: ${data.priority.replace('_', ' ').toUpperCase()}\nDestination hospital ID: ${data.target_hospital_id}\n\nStay on this screen to track the ambulance.`,
      )
      navigation.replace('RideStatus', { rideId: data.ride_id, emergency: true })
    } catch (e) {
      Alert.alert('Dispatch failed', String(e?.response?.data?.detail || e.message))
    }
    setSubmitting(false)
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.banner}>
        <Text style={styles.bannerT}>🚨 We need a few quick details</Text>
        <Text style={styles.bannerSub}>Stay on the line. The ambulance is on the way before you finish.</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.lab}>📍 Incident location (auto)</Text>
        <Text style={styles.addr} numberOfLines={2}>{addr || 'Locating…'}</Text>

        <Text style={styles.lab}>🪧 Landmark (optional but helpful)</Text>
        <TextInput style={styles.input} value={landmark} onChangeText={setLandmark}
          placeholder="e.g. near Konyo Konyo market, blue gate" />

        <Text style={styles.lab}>🩺 What is the emergency?</Text>
        <View style={styles.chips}>
          {CONDITIONS.map(c => (
            <TouchableOpacity key={c.k} onPress={() => setCondition(c.k)}
              style={[styles.chip, condition === c.k && styles.chipOn]}>
              <Text style={condition === c.k ? styles.chipTOn : styles.chipT}>{c.l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.lab}>👁 Consciousness</Text>
        <View style={styles.chips}>
          {['alert', 'confused', 'unconscious'].map(v => (
            <TouchableOpacity key={v} onPress={() => setConsciousness(v)}
              style={[styles.chip, consciousness === v && styles.chipOn]}>
              <Text style={consciousness === v ? styles.chipTOn : styles.chipT}>{v}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.lab}>🫁 Breathing</Text>
        <View style={styles.chips}>
          {['normal', 'labored', 'none'].map(v => (
            <TouchableOpacity key={v} onPress={() => setBreathing(v)}
              style={[styles.chip, breathing === v && styles.chipOn]}>
              <Text style={breathing === v ? styles.chipTOn : styles.chipT}>{v}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.toggleRow}>
          <Text style={styles.lab}>🩸 Heavy bleeding?</Text>
          <Switch value={bleeding} onValueChange={setBleeding} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.lab}>🤝 I am with the patient</Text>
          <Switch value={withPatient} onValueChange={setWithPatient} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.lab}>💛 Request NGO subsidy (50% off)</Text>
          <Switch value={requestSubsidy} onValueChange={setRequestSubsidy} />
        </View>

        <Text style={styles.lab}>Patient age (optional)</Text>
        <TextInput style={styles.input} keyboardType="number-pad" value={age} onChangeText={setAge} />

        <TouchableOpacity style={styles.btn} onPress={dispatch} disabled={submitting}>
          {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnT}>🚑 DISPATCH AMBULANCE NOW</Text>}
        </TouchableOpacity>
        <Text style={styles.disclaimer}>If patient is not breathing or unresponsive, also call +211 911 immediately.</Text>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#dc2626', padding: 16 },
  bannerT: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  bannerSub: { color: '#fee2e2', marginTop: 4 },
  body: { padding: 16 },
  lab: { color: '#334155', marginTop: 14, marginBottom: 4, fontWeight: '600' },
  addr: { color: '#0f172a', backgroundColor: '#f1f5f9', padding: 10, borderRadius: 8 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 4 },
  chipOn: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
  chipT: { color: '#0f172a' }, chipTOn: { color: '#fff' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  btn: { backgroundColor: '#dc2626', padding: 18, borderRadius: 14, marginTop: 24 },
  btnT: { color: '#fff', textAlign: 'center', fontSize: 16, fontWeight: 'bold' },
  disclaimer: { color: '#64748b', fontSize: 12, textAlign: 'center', marginTop: 12 },
})
