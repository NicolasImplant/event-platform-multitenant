import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { speakerService } from '@/services'
import { getErrorMessage } from '@/services/http'
import type { SpeakerCreate, SpeakerUpdate } from '@/types'

export const SPEAKERS_QUERY_KEY = 'speakers'

export function useSpeakers() {
  return useQuery({
    queryKey: [SPEAKERS_QUERY_KEY],
    queryFn: () => speakerService.list(),
  })
}

function useInvalidateSpeakers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: [SPEAKERS_QUERY_KEY] })
  }
}

export function useCreateSpeaker() {
  const { t } = useTranslation()
  const invalidate = useInvalidateSpeakers()

  return useMutation({
    mutationFn: (data: SpeakerCreate) => speakerService.create(data),
    onSuccess: () => {
      toast.success(t('speakers.createSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useUpdateSpeaker(speakerId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateSpeakers()

  return useMutation({
    mutationFn: (data: SpeakerUpdate) => speakerService.update(speakerId, data),
    onSuccess: () => {
      toast.success(t('speakers.updateSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}

export function useUploadSpeakerPhoto(speakerId: string) {
  const { t } = useTranslation()
  const invalidate = useInvalidateSpeakers()

  return useMutation({
    mutationFn: (file: File) => speakerService.uploadPhoto(speakerId, file),
    onSuccess: () => {
      toast.success(t('speakers.photoUploadSuccess'))
      invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })
}
