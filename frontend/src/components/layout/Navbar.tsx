import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useAuthStore } from '@/store/auth.store'
import { ROUTES } from '@/constants'
import { Button } from '@/components/ui'
import { UserRole } from '@/types'

export function Navbar() {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const user = useAuthStore((state) => state.user)

  const isAdmin = user?.role === UserRole.ADMIN
  const isAdminOrPromotor = isAdmin || user?.role === UserRole.PROMOTOR
  const isAsistente = user?.role === UserRole.ASISTENTE

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'
    }`

  return (
    <header className="border-b border-gray-200 bg-white shadow-sm">
      <nav
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8"
        aria-label="Navegación principal"
      >
        <Link
          to={ROUTES.EVENTS}
          className="text-xl font-bold text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {t('app.name')}
        </Link>

        <div className="flex items-center gap-1 sm:gap-4">
          <NavLink to={ROUTES.EVENTS} className={navLinkClass}>
            {t('nav.events')}
          </NavLink>

          {isAsistente && (
            <NavLink to={ROUTES.MY_REGISTRATIONS} className={navLinkClass}>
              {t('nav.myRegistrations')}
            </NavLink>
          )}

          {isAdminOrPromotor && (
            <NavLink to={ROUTES.SPEAKERS} className={navLinkClass}>
              {t('nav.speakers')}
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to={ROUTES.USERS} className={navLinkClass}>
              {t('nav.users')}
            </NavLink>
          )}

          <NavLink to={ROUTES.PROFILE} className={navLinkClass}>
            {t('nav.profile')}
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
