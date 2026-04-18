import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { Button, Input } from '@/components/ui'
import type { LoginRequest } from '@/types'

const schema = z.object({
  tenant_slug: z
    .string()
    .min(1, 'Requerido')
    .regex(/^[a-z0-9-]+$/, 'Solo letras minúsculas, números y guiones'),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
})

interface LoginFormProps {
  onSubmit: (data: LoginRequest) => void
  isLoading: boolean
}

export function LoginForm({ onSubmit, isLoading }: LoginFormProps) {
  const { t } = useTranslation()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginRequest>({ resolver: zodResolver(schema) })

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
        autoComplete="current-password"
        error={errors.password?.message}
        required
        {...register('password')}
      />
      <Button type="submit" loading={isLoading} className="mt-2 w-full">
        {t('auth.login')}
      </Button>
    </form>
  )
}
