import React, { createContext, useContext, useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null)
  const [user, setUser] = useState(null)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem('token')
      const u = await AsyncStorage.getItem('user')
      if (t) setToken(t)
      if (u) setUser(JSON.parse(u))
      setHydrated(true)
    })()
  }, [])

  const signIn = async (t, u) => {
    setToken(t); setUser(u)
    await AsyncStorage.setItem('token', t)
    await AsyncStorage.setItem('user', JSON.stringify(u))
  }
  const signOut = async () => {
    setToken(null); setUser(null)
    await AsyncStorage.multiRemove(['token', 'user'])
  }

  return (
    <AuthCtx.Provider value={{ token, user, hydrated, signIn, signOut }}>
      {children}
    </AuthCtx.Provider>
  )
}
