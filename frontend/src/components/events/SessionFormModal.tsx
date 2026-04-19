import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { Modal, Button, Input, Textarea, Select } from '@/components/ui'
import type { SessionResponse, SessionCreate, SpeakerResponse } from '@/types'

const schema = z
  .object({
    title: z.string().min(2, 'Mínimo 2 caracteres'),
    description: z.string().optional(),
    room: z.string().optional(),
    start_time: z.string().min(1, 'Requerido'),
    end_time: z.string().min(1, 'Requerido'),
    max_capacity: z.coerce.number().int().positive().optional().or(z.literal('')),
    speaker_id: z.string().optional(),
  })
  .refine((d) => !d.end_time || !d.start_time || d.end_time > d.start_time, {
    message: 'La hora de fin debe ser posterior a la de inicio',
    path: ['end_time'],
  })

type FormValues = z.infer<typeof schema>

interface SessionFormModalProps {
  open: boolean
  onClose: () => void
  onSubmit: (data: SessionCreate) => void | Promise<void>
  isPending: boolean
  session?: SessionResponse
  speakers: SpeakerResponse[]
}

export function SessionFormModal({
  open,
  onClose,
  onSubmit,
  isPending,
  session,
  speakers,
}: SessionFormModalProps) {
  const { t } = useTranslation()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (open) {
      if (session) {
        reset({
          title: session.title,
          description: session.description ?? '',
          room: session.room ?? '',
          start_time: session.start_time.slice(0, 16),
          end_time: session.end_time.slice(0, 16),
          max_capacity: session.max_capacity ?? '',
          speaker_id: session.speaker_id ?? '',
        })
      } else {
        reset({ title: '', description: '', room: '', start_time: '', end_time: '', max_capacity: '', speaker_id: '' })
      }
    }
  }, [open, session, reset])

  const speakerOptions = [
    { value: '', label: t('sessions.form.speakerNone') },
    ...speakers.map((s) => ({ value: s.id, label: s.name })),
  ]

  const handleFormSubmit = (values: FormValues) => {
    const payload: SessionCreate = {
      title: values.title,
      start_time: values.start_time + ':00',
      end_time: values.end_time + ':00',
      description: values.description || undefined,
      room: values.room || undefined,
      max_capacity: values.max_capacity === '' ? undefined : Number(values.max_capacity),
      speaker_id: values.speaker_id || undefined,
    }
    void onSubmit(payload)
  }

  const title = session ? t('sessions.edit') : t('sessions.create')

  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-4" noValidate>
        <Input
          label={t('sessions.form.title')}
          error={errors.title?.message}
          required
          {...register('title')}
        />
        <Textarea
          label={t('sessions.form.description')}
          error={errors.description?.message}
          placeholder={t('events.form.descriptionPlaceholder')}
          {...register('description')}
        />
        <Input
          label={t('sessions.form.room')}
          error={errors.room?.message}
          {...register('room')}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('sessions.form.startTime')}
            type="datetime-local"
            error={errors.start_time?.message}
            required
            {...register('start_time')}
          />
          <Input
            label={t('sessions.form.endTime')}
            type="datetime-local"
            error={errors.end_time?.message}
            required
            {...register('end_time')}
          />
        </div>
        <Input
          label={t('sessions.form.maxCapacity')}
          type="number"
          hint={t('sessions.form.maxCapacityHint')}
          error={errors.max_capacity?.message}
          min={1}
          {...register('max_capacity')}
        />
        <Select
          label={t('sessions.form.speaker')}
          options={speakerOptions}
          error={errors.speaker_id?.message}
          {...register('speaker_id')}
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
