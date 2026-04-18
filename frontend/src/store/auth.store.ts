import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CurrentUserResponse } from '@/types'
import { tokenStorage } from '@/services/http'

interface AuthState {
  user: CurrentUserResponse | null
  isAuthenticated: boolean
  setUser: (user: CurrentUserResponse) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,

      setUser: (user) => set({ user, isAuthenticated: true }),

      clearAuth: () => {
        tokenStorage.clear()
        set({ user: null, isAuthenticated: false })
      },
    }),
    {
      name: 'mis-eventos-auth',
      // Solo persiste datos del usuario, no las funciones
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
)
