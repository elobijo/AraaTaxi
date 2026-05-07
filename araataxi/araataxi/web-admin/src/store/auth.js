import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useAuth = create(persist(
  (set) => ({
    token: null, user: null, role: null,
    setAuth: (token, user, role) => set({ token, user, role }),
    logout: () => set({ token: null, user: null, role: null }),
  }),
  { name: 'araataxi-auth' }
))
