import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { eventService } from '@/services'
import { getErrorMessage } from '@/services/http'
import { EVENT_QUERY_KEY } from './useEvent'
import { EVENTS_QUERY_KEY } from './useEvents'

export function useRegistration(eventId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: [EVENT_QUERY_KEY, eventId] })
    void queryClient.invalidateQueries({ queryKey: [EVENTS_QUERY_KEY] })
    void queryClient.invalidateQueries({ queryKey: ['my-registrations'] })
  }

  const registerMutation = useMutation({
    mutationFn: () => eventService.register(eventId),
    onSuccess: () => {
      toast.success(t('events.registrationSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })

  const cancelMutation = useMutation({
    mutationFn: () => eventService.cancelRegistration(eventId),
    onSuccess: () => {
      toast.success(t('events.cancellationSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })

  return {
    register: registerMutation.mutate,
    cancel: cancelMutation.mutate,
    isRegistering: registerMutation.isPending,
    isCancelling: cancelMutation.isPending,
  }
}
