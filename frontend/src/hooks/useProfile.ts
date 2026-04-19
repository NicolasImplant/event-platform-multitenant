import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { userService } from '@/services'
import { useAuthStore } from '@/store/auth.store'
import { getErrorMessage } from '@/services/http'
import type { UserProfileUpdate } from '@/types'

export const PROFILE_QUERY_KEY = 'profile'

export function useProfile() {
  return useQuery({
    queryKey: [PROFILE_QUERY_KEY],
    queryFn: () => userService.me(),
  })
}

export function useUpdateProfile() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const setUser = useAuthStore((state) => state.setUser)

  return useMutation({
    mutationFn: (data: UserProfileUpdate) => userService.updateMe(data),
    onSuccess: (updated) => {
      toast.success(t('profile.editSuccess'))
      void queryClient.invalidateQueries({ queryKey: [PROFILE_QUERY_KEY] })
      // Sync Zustand store so Navbar reflects updated name immediately
      setUser({
        id: updated.id,
        tenant_id: updated.tenant_id,
        email: updated.email,
        full_name: updated.full_name,
        role: updated.role,
        is_active: updated.is_active,
        is_verified: updated.is_verified,
      })
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}
