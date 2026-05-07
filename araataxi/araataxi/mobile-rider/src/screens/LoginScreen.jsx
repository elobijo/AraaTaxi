import { useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native'
import { api } from '../api'
import { useAuth } from '../auth'

export default function LoginScreen() {
  const [phone, setPhone] = useState('+211')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('phone')
  const [loading, setLoading] = useState(false)
  const { signIn } = useAuth()

  const sendOtp = async () => {
    if (!phone || phone.length < 6) return Alert.alert('Phone', 'Enter your phone number')
    setLoading(true)
    try {
      const r = await api.post('/auth/otp/request', { phone })
      Alert.alert('OTP sent', `Dev code: ${r.data.debug_code_dev_only || '(check SMS)'}`)
      setStep('code')
    } catch (e) { Alert.alert('Error', String(e?.response?.data?.detail || e.message)) }
    setLoading(false)
  }

  const verify = async () => {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/otp/verify', { phone, code })
      await signIn(data.access_token, { id: data.user_id, role: data.role, phone })
    } catch (e) { Alert.alert('Error', String(e?.response?.data?.detail || e.message)) }
    setLoading(false)
  }

  return (
    <View style={styles.c}>
      <Text style={styles.logo}>🚕</Text>
      <Text style={styles.h1}>AraaTaxi</Text>
      <Text style={styles.sub}>Ride · Boda · Ambulance — one tap</Text>

      {step === 'phone' ? (
        <>
          <Text style={styles.lab}>Phone number</Text>
          <TextInput style={styles.input} keyboardType="phone-pad" placeholder="+211 …"
            value={phone} onChangeText={setPhone} />
          <TouchableOpacity style={styles.btn} onPress={sendOtp} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnT}>Send code</Text>}
          </TouchableOpacity>
        </>
      ) : (
        <>
          <Text style={styles.lab}>Enter the 6-digit code sent to {phone}</Text>
          <TextInput style={styles.input} keyboardType="number-pad" maxLength={6}
            value={code} onChangeText={setCode} placeholder="••••••" />
          <TouchableOpacity style={styles.btn} onPress={verify} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnT}>Verify & sign in</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setStep('phone')}><Text style={styles.link}>← change phone</Text></TouchableOpacity>
        </>
      )}

      <Text style={styles.tos}>By continuing you agree to AraaTaxi's terms — free emergency hotline +211 911</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  c: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#fff' },
  logo: { fontSize: 64, textAlign: 'center' },
  h1: { fontSize: 32, fontWeight: 'bold', textAlign: 'center', color: '#0f172a' },
  sub: { textAlign: 'center', color: '#64748b', marginBottom: 32 },
  lab: { color: '#334155', marginBottom: 4, marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, padding: 14, fontSize: 16 },
  btn: { backgroundColor: '#f97316', padding: 14, borderRadius: 12, marginTop: 16 },
  btnT: { color: '#fff', textAlign: 'center', fontWeight: '600', fontSize: 16 },
  link: { textAlign: 'center', color: '#f97316', marginTop: 16 },
  tos: { textAlign: 'center', color: '#94a3b8', marginTop: 32, fontSize: 12 },
})
