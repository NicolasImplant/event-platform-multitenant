import { useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { useEvent } from '@/hooks/useEvent'
import { useCreateEvent, useUpdateEvent, useUploadEventImage } from '@/hooks/useEventMutations'
import { Button, Input, Textarea, Spinner } from '@/components/ui'
import { ROUTES } from '@/constants'
import { UPLOAD_MAX_SIZE_BYTES, UPLOAD_ALLOWED_MIME_TYPES } from '@/constants/api'

const schema = z
  .object({
    title: z.string().min(2, 'Mínimo 2 caracteres'),
    description: z.string().optional(),
    location: z.string().min(2, 'Requerido'),
    start_date: z.string().min(1, 'Requerido'),
    end_date: z.string().min(1, 'Requerido'),
    max_capacity: z.coerce.number().int().positive('Debe ser mayor a 0'),
    tags: z.string().optional(),
  })
  .refine((d) => d.end_date > d.start_date, {
    message: 'La fecha de fin debe ser posterior a la de inicio',
    path: ['end_date'],
  })

type FormValues = z.infer<typeof schema>

export function EventFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: event, isLoading: isLoadingEvent } = useEvent(id ?? '')

  const createEvent = useCreateEvent()
  const updateEvent = useUpdateEvent(id ?? '')
  const uploadImage = useUploadEventImage(id ?? '')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (isEdit && event) {
      reset({
        title: event.title,
        description: event.description ?? '',
        location: event.location,
        start_date: event.start_date.slice(0, 16),
        end_date: event.end_date.slice(0, 16),
        max_capacity: event.max_capacity,
        tags: event.tags ?? '',
      })
    }
  }, [isEdit, event, reset])

  const onSubmit = (values: FormValues) => {
    const payload = {
      ...values,
      start_date: values.start_date + ':00',
      end_date: values.end_date + ':00',
      description: values.description || undefined,
      tags: values.tags || undefined,
    }

    if (isEdit) {
      updateEvent.mutate(payload)
    } else {
      createEvent.mutate(payload)
    }
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    uploadImage.mutate(file)
  }

  if (isEdit && isLoadingEvent) {
    return (
      <div className="flex justify-center py-20" role="status">
        <Spinner size="lg" />
      </div>
    )
  }

  const isPending = createEvent.isPending || updateEvent.isPending

  return (
    <div className="mx-auto max-w-2xl">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-4">
        ← {t('common.back')}
      </Button>

      <div className="rounded-xl bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">
          {isEdit ? t('events.edit') : t('events.create')}
        </h1>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
          <Input
            label={t('events.form.title')}
            placeholder={t('events.form.titlePlaceholder')}
            error={errors.title?.message}
            required
            {...register('title')}
          />

          <Textarea
            label={t('events.form.description')}
            placeholder={t('events.form.descriptionPlaceholder')}
            error={errors.description?.message}
            rows={4}
            {...register('description')}
          />

          <Input
            label={t('events.form.location')}
            placeholder={t('events.form.locationPlaceholder')}
            error={errors.location?.message}
            required
            {...register('location')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('events.form.startDate')}
              type="datetime-local"
              error={errors.start_date?.message}
              required
              {...register('start_date')}
            />
            <Input
              label={t('events.form.endDate')}
              type="datetime-local"
              error={errors.end_date?.message}
              required
              {...register('end_date')}
            />
          </div>

          <Input
            label={t('events.form.maxCapacity')}
            type="number"
            min={1}
            error={errors.max_capacity?.message}
            required
            {...register('max_capacity')}
          />

          <Input
            label={t('events.form.tags')}
            hint={t('events.form.tagsHint')}
            error={errors.tags?.message}
            {...register('tags')}
          />

          {isEdit && (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-700">{t('events.form.image')}</span>
              <p className="text-xs text-gray-500">{t('events.form.imageHint')}</p>
              {event?.image_url && (
                <img
                  src={event.image_url}
                  alt={event.title}
                  className="mb-2 h-32 w-full rounded-lg object-cover"
                />
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleImageChange}
                aria-label={t('events.form.image')}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={uploadImage.isPending}
                onClick={() => fileInputRef.current?.click()}
                className="self-start"
              >
                {event?.image_url ? t('events.form.imageChange') : t('common.uploadImage')}
              </Button>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate(isEdit ? `/eventos/${id}` : ROUTES.EVENTS)}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
