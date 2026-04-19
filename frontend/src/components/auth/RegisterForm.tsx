import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { Button, Input } from '@/components/ui'
import type { RegisterRequest } from '@/types'

const schema = z.object({
  tenant_slug: z
    .string()
    .min(1, 'Requerido')
    .regex(/^[a-z0-9-]+$/, 'Solo letras minúsculas, números y guiones'),
  tenant_name: z.string().min(2, 'Mínimo 2 caracteres'),
  full_name: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
})

interface RegisterFormProps {
  onSubmit: (data: RegisterRequest) => void
  isLoading: boolean
  apiError?: string
}

export function RegisterForm({ onSubmit, isLoading, apiError }: RegisterFormProps) {
  const { t } = useTranslation()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterRequest>({ resolver: zodResolver(schema) })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <Input
        label={t('auth.tenantSlug')}
        hint={t('auth.tenantSlugHint')}
        error={errors.tenant_slug?.message}
        autoComplete="organization"
        required
        {...register('tenant_slug')}
      />
      <Input
        label={t('auth.tenantName')}
        error={errors.tenant_name?.message}
        required
        {...register('tenant_name')}
      />
      <Input
        label={t('auth.fullName')}
        autoComplete="name"
        error={errors.full_name?.message}
        required
        {...register('full_name')}
      />
      <Input
        label={t('auth.email')}
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        required
        {...register('email')}
      />
      <Input
        label={t('auth.password')}
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        required
        {...register('password')}
      />
      {apiError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiError}
        </p>
      )}
      <Button type="submit" loading={isLoading} className="mt-2 w-full">
        {t('auth.register')}
      </Button>
    </form>
  )
}
