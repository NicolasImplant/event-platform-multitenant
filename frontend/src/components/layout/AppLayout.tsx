import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { Navbar } from './Navbar'
import { ErrorBoundary } from '@/components/ui'
import { useAuthStore } from '@/store/auth.store'

export function AppLayout() {
  const clearAuth = useAuthStore((state) => state.clearAuth)

  // Escucha el evento 'auth:expired' emitido por silentRefresh en http.ts
  // cuando el refresh token también expiró. Limpia el estado y redirige al login.
  useEffect(() => {
    const handler = () => clearAuth()
    window.addEventListener('auth:expired', handler as EventListener)
    return () => window.removeEventListener('auth:expired', handler as EventListener)
  }, [clearAuth])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { maxWidth: '400px' },
        }}
      />
    </div>
  )
}
