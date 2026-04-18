import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AppLayout, ProtectedRoute } from '@/components/layout'
import { Spinner } from '@/components/ui'
import { ROUTES } from '@/constants'

// Code splitting: cada página se carga de forma lazy
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const EventsPage = lazy(() =>
  import('@/pages/EventsPage').then((m) => ({ default: m.EventsPage })),
)
const EventDetailPage = lazy(() =>
  import('@/pages/EventDetailPage').then((m) => ({ default: m.EventDetailPage })),
)
const MyRegistrationsPage = lazy(() =>
  import('@/pages/MyRegistrationsPage').then((m) => ({ default: m.MyRegistrationsPage })),
)

function PageLoader() {
  return (
    <div className="flex h-screen items-center justify-center">
      <Spinner size="lg" />
    </div>
  )
}

const router = createBrowserRouter([
  // Rutas públicas
  {
    path: ROUTES.LOGIN,
    element: (
      <Suspense fallback={<PageLoader />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    path: ROUTES.REGISTER,
    element: (
      <Suspense fallback={<PageLoader />}>
        <RegisterPage />
      </Suspense>
    ),
  },
  // Rutas protegidas — requieren autenticación
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            path: ROUTES.HOME,
            element: <Navigate to={ROUTES.EVENTS} replace />,
          },
          {
            path: ROUTES.EVENTS,
            element: (
              <Suspense fallback={<PageLoader />}>
                <EventsPage />
              </Suspense>
            ),
          },
          {
            path: ROUTES.EVENT_DETAIL,
            element: (
              <Suspense fallback={<PageLoader />}>
                <EventDetailPage />
              </Suspense>
            ),
          },
          {
            path: ROUTES.MY_REGISTRATIONS,
            element: (
              <Suspense fallback={<PageLoader />}>
                <MyRegistrationsPage />
              </Suspense>
            ),
          },
        ],
      },
    ],
  },
  // Catch-all
  {
    path: '*',
    element: <Navigate to={ROUTES.EVENTS} replace />,
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
