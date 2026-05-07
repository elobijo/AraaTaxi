import axios from 'axios'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'

const API_URL = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:8000/api/v1'

export const api = axios.create({ baseURL: API_URL, timeout: 20000 })
api.interceptors.request.use(async (config) => {
  const t = await AsyncStorage.getItem('token')
  if (t) config.headers.Authorization = `Bearer ${t}`
  return config
})
