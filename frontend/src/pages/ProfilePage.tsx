import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { useProfile, useUpdateProfile } from '@/hooks/useProfile'
import { Button, Input, Spinner } from '@/components/ui'
import { UserRole } from '@/types'

const schema = z.object({
  full_name: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email inválido'),
})

type FormValues = z.infer<typeof schema>

const ROLE_LABEL: Record<string, string> = {
  [UserRole.ADMIN]: 'Administrador',
  [UserRole.PROMOTOR]: 'Promotor',
  [UserRole.ASISTENTE]: 'Asistente',
}

export function ProfilePage() {
  const { t } = useTranslation()
  const { data: profile, isLoading } = useProfile()
  const updateProfile = useUpdateProfile()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (profile) {
      reset({ full_name: profile.full_name, email: profile.email })
    }
  }, [profile, reset])

  const onSubmit = (values: FormValues) => {
    updateProfile.mutate(values)
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-20" role="status">
        <Spinner size="lg" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="rounded-xl bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">{t('profile.title')}</h1>

        {profile && (
          <div className="mb-6 flex items-center gap-4 rounded-lg bg-gray-50 px-4 py-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-600">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{profile.full_name}</p>
              <p className="text-sm text-gray-500">
                {t('profile.role')}: {ROLE_LABEL[profile.role] ?? profile.role}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <Input
            label={t('profile.form.fullName')}
            error={errors.full_name?.message}
            required
            {...register('full_name')}
          />
          <Input
            label={t('profile.form.email')}
            type="email"
            error={errors.email?.message}
            required
            {...register('email')}
          />

          <div className="flex justify-end border-t border-gray-100 pt-4">
            <Button type="submit" loading={updateProfile.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
