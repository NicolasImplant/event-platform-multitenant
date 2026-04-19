import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { RegisterForm } from '@/components/auth'
import { useAuth } from '@/hooks/useAuth'
import { getErrorMessage } from '@/services/http'
import { ApiException } from '@/types'
import { ROUTES } from '@/constants'

export function RegisterPage() {
  const { t } = useTranslation()
  const { register, isRegistering, registerError } = useAuth()

  const inlineError = registerError
    ? registerError instanceof ApiException && registerError.code === 'ALREADY_EXISTS'
      ? t('auth.tenantSlugTaken')
      : getErrorMessage(registerError)
    : undefined

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">{t('app.name')}</h1>
          <p className="mt-2 text-gray-600">{t('auth.registerSubtitle')}</p>
        </div>

        <div className="rounded-xl bg-white p-8 shadow-md">
          <RegisterForm onSubmit={register} isLoading={isRegistering} apiError={inlineError} />

          <p className="mt-6 text-center text-sm text-gray-600">
            {t('auth.hasAccount')}{' '}
            <Link
              to={ROUTES.LOGIN}
              className="font-medium text-blue-600 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
            >
              {t('auth.loginLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
