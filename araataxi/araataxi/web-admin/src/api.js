import axios from 'axios'
import { useAuth } from './store/auth'

export const api = axios.create({ baseURL: '/api/v1' })
api.interceptors.request.use((config) => {
  const t = useAuth.getState().token
  if (t) config.headers.Authorization = `Bearer ${t}`
  return config
})
