import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { eventService } from '@/services'
import { getErrorMessage } from '@/services/http'
import { ROUTES } from '@/constants'
import { EVENT_QUERY_KEY } from './useEvent'
import { EVENTS_QUERY_KEY } from './useEvents'
import type { EventCreate, EventUpdate } from '@/types'

function useInvalidateEvents(eventId?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: [EVENTS_QUERY_KEY] })
    if (eventId) {
      void queryClient.invalidateQueries({ queryKey: [EVENT_QUERY_KEY, eventId] })
    }
  }
}

export function useCreateEvent() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const invalidate = useInvalidateEvents()

  return useMutation({
    mutationFn: (data: EventCreate) => eventService.create(data),
    onSuccess: (event) => {
      toast.success(t('events.createSuccess'))
      invalidate()
      navigate(`/eventos/${event.id}`)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useUpdateEvent(eventId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateEvents(eventId)

  return useMutation({
    mutationFn: (data: EventUpdate) => eventService.update(eventId, data),
    onSuccess: () => {
      toast.success(t('events.updateSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useDeleteEvent() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const invalidate = useInvalidateEvents()

  return useMutation({
    mutationFn: (eventId: string) => eventService.delete(eventId),
    onSuccess: () => {
      toast.success(t('events.deleteSuccess'))
      invalidate()
      navigate(ROUTES.EVENTS)
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useUploadEventImage(eventId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateEvents(eventId)

  return useMutation({
    mutationFn: (file: File) => eventService.uploadImage(eventId, file),
    onSuccess: () => {
      toast.success(t('events.imageUploadSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}
