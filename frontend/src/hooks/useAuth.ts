import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services'
import { tokenStorage, getErrorMessage } from '@/services/http'
import { ROUTES } from '@/constants'
import type { LoginRequest, RegisterRequest } from '@/types'

export function useAuth() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { user, isAuthenticated, setUser, clearAuth } = useAuthStore()

  const loginMutation = useMutation({
    mutationFn: async (data: LoginRequest) => {
      const tokens = await authService.login(data)
      tokenStorage.set(tokens.access_token, tokens.refresh_token, data.tenant_slug)
      return authService.me()
    },
    onSuccess: (me) => {
      setUser(me)
      navigate(ROUTES.EVENTS)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterRequest) => {
      const tokens = await authService.register(data)
      tokenStorage.set(tokens.access_token, tokens.refresh_token, data.tenant_slug)
      return authService.me()
    },
    onSuccess: (me) => {
      setUser(me)
      toast.success(t('auth.registerSuccess'))
      navigate(ROUTES.EVENTS)
    },
    onError: () => {
      // El error se muestra inline en RegisterPage; no duplicar con toast
    },
  })

  const logout = () => {
    clearAuth()
    navigate(ROUTES.LOGIN)
  }

  return {
    user,
    isAuthenticated,
    login: loginMutation.mutate,
    register: registerMutation.mutate,
    logout,
    isLoggingIn: loginMutation.isPending,
    isRegistering: registerMutation.isPending,
    registerError: registerMutation.error,
  }
}
