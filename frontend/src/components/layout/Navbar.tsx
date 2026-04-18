import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants'
import { Button } from '@/components/ui'

export function Navbar() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()

  return (
    <header className="border-b border-gray-200 bg-white shadow-sm">
      <nav
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8"
        aria-label={t('nav.events')}
      >
        <Link
          to={ROUTES.EVENTS}
          className="text-xl font-bold text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {t('app.name')}
        </Link>

        <div className="flex items-center gap-4">
          <NavLink
            to={ROUTES.EVENTS}
            className={({ isActive }) =>
              `text-sm font-medium transition-colors ${
                isActive ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'
              }`
            }
          >
            {t('nav.events')}
          </NavLink>

          <NavLink
            to={ROUTES.MY_REGISTRATIONS}
            className={({ isActive }) =>
              `text-sm font-medium transition-colors ${
                isActive ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'
              }`
            }
          >
            {t('nav.myRegistrations')}
          </NavLink>

          {user && (
            <span className="hidden text-sm text-gray-500 sm:block" aria-label="Usuario actual">
              {user.full_name}
            </span>
          )}

          <Button variant="ghost" size="sm" onClick={logout}>
            {t('auth.logout')}
          </Button>
        </div>
      </nav>
    </header>
  )
}
