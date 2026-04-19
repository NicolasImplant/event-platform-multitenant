import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import {
  useSpeakers,
  useCreateSpeaker,
  useUpdateSpeaker,
  useUploadSpeakerPhoto,
} from '@/hooks/useSpeakers'
import { Button, Input, Textarea, Modal, EmptyState, Spinner } from '@/components/ui'
import { UPLOAD_MAX_SIZE_BYTES, UPLOAD_ALLOWED_MIME_TYPES } from '@/constants/api'
import type { SpeakerResponse } from '@/types'

const schema = z.object({
  name: z.string().min(2, 'Mínimo 2 caracteres'),
  bio: z.string().optional(),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
})

type FormValues = z.infer<typeof schema>

function SpeakerFormModal({
  open,
  onClose,
  speaker,
}: {
  open: boolean
  onClose: () => void
  speaker?: SpeakerResponse
}) {
  const { t } = useTranslation()
  const createSpeaker = useCreateSpeaker()
  const updateSpeaker = useUpdateSpeaker(speaker?.id ?? '')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: speaker
      ? { name: speaker.name, bio: speaker.bio ?? '', email: speaker.email ?? '' }
      : { name: '', bio: '', email: '' },
  })

  const onSubmit = (values: FormValues) => {
    const payload = {
      name: values.name,
      bio: values.bio || undefined,
      email: values.email || undefined,
    }
    const mutation = speaker ? updateSpeaker : createSpeaker
    mutation.mutate(payload, {
      onSuccess: () => {
        reset()
        onClose()
      },
    })
  }

  const isPending = createSpeaker.isPending || updateSpeaker.isPending
  const title = speaker ? t('speakers.edit') : t('speakers.create')

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <Input
          label={t('speakers.form.name')}
          error={errors.name?.message}
          required
          {...register('name')}
        />
        <Textarea
          label={t('speakers.form.bio')}
          placeholder={t('speakers.form.bioPlaceholder')}
          error={errors.bio?.message}
          {...register('bio')}
        />
        <Input
          label={t('speakers.form.email')}
          type="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={isPending}>
            {t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function PhotoUploadButton({ speaker }: { speaker: SpeakerResponse }) {
  const { t } = useTranslation()
  const uploadPhoto = useUploadSpeakerPhoto(speaker.id)
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label={t('speakers.uploadPhoto')}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (!file) return
          if (file.size > UPLOAD_MAX_SIZE_BYTES) {
            alert(t('errors.FILE_SIZE_EXCEEDED'))
            return
          }
          if (!UPLOAD_ALLOWED_MIME_TYPES.includes(file.type as (typeof UPLOAD_ALLOWED_MIME_TYPES)[number])) {
            alert(t('errors.FILE_TYPE_NOT_ALLOWED'))
            return
          }
          uploadPhoto.mutate(file)
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        loading={uploadPhoto.isPending}
        onClick={() => inputRef.current?.click()}
      >
        {t('speakers.uploadPhoto')}
      </Button>
    </>
  )
}

export function SpeakersPage() {
  const { t } = useTranslation()
  const { data: speakers = [], isLoading } = useSpeakers()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<SpeakerResponse | undefined>()

  const openCreate = () => {
    setEditing(undefined)
    setFormOpen(true)
  }

  const openEdit = (speaker: SpeakerResponse) => {
    setEditing(speaker)
    setFormOpen(true)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{t('speakers.title')}</h1>
        <div className="flex items-center gap-3">
          {speakers.length > 0 && (
            <span className="text-sm text-gray-500">
              {t(`speakers.total_${speakers.length === 1 ? 'one' : 'other'}`, {
                count: speakers.length,
              })}
            </span>
          )}
          <Button onClick={openCreate}>{t('speakers.create')}</Button>
        </div>
      </div>

      {isLoading && (
        <div className="flex justify-center py-12" role="status">
          <Spinner size="lg" />
        </div>
      )}

      {!isLoading && speakers.length === 0 && (
        <EmptyState title={t('speakers.empty')} description={t('speakers.emptyDescription')} />
      )}

      {speakers.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={t('speakers.title')}>
          {speakers.map((speaker) => (
            <li key={speaker.id} className="flex flex-col rounded-xl bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-start gap-3">
                {speaker.photo_url ? (
                  <img
                    src={speaker.photo_url}
                    alt={speaker.name}
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-lg font-bold text-blue-600">
                    {speaker.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-gray-900">{speaker.name}</h2>
                  {speaker.email && (
                    <p className="truncate text-xs text-gray-500">{speaker.email}</p>
                  )}
                </div>
              </div>

              {speaker.bio && (
                <p className="mb-3 line-clamp-3 flex-1 text-sm text-gray-600">{speaker.bio}</p>
              )}

              <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                <Button variant="secondary" size="sm" onClick={() => openEdit(speaker)}>
                  {t('common.edit')}
                </Button>
                <PhotoUploadButton speaker={speaker} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <SpeakerFormModal open={formOpen} onClose={() => setFormOpen(false)} speaker={editing} />
    </div>
  )
}
