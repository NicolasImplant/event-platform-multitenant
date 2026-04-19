import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { userService } from '@/services'
import { getErrorMessage } from '@/services/http'
import type { UserCreate, UserUpdate } from '@/types'

export const USERS_QUERY_KEY = 'users'

export function useUsers(offset = 0, limit = 20) {
  return useQuery({
    queryKey: [USERS_QUERY_KEY, offset, limit],
    queryFn: () => userService.list(offset, limit),
  })
}

function useInvalidateUsers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: [USERS_QUERY_KEY] })
  }
}

export function useCreateUser() {
  const { t } = useTranslation()
  const invalidate = useInvalidateUsers()

  return useMutation({
    mutationFn: (data: UserCreate) => userService.create(data),
    onSuccess: () => {
      toast.success(t('users.createSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useUpdateUser(userId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateUsers()

  return useMutation({
    mutationFn: (data: UserUpdate) => userService.update(userId, data),
    onSuccess: () => {
      toast.success(t('users.updateSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useDeactivateUser() {
  const { t } = useTranslation()
  const invalidate = useInvalidateUsers()

  return useMutation({
    mutationFn: (userId: string) => userService.deactivate(userId),
    onSuccess: () => {
      toast.success(t('users.deactivateSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}
