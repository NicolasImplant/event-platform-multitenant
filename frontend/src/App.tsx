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
const EventFormPage = lazy(() =>
  import('@/pages/EventFormPage').then((m) => ({ default: m.EventFormPage })),
)
const MyRegistrationsPage = lazy(() =>
  import('@/pages/MyRegistrationsPage').then((m) => ({ default: m.MyRegistrationsPage })),
)
const SpeakersPage = lazy(() =>
  import('@/pages/SpeakersPage').then((m) => ({ default: m.SpeakersPage })),
)
const UsersPage = lazy(() =>
  import('@/pages/UsersPage').then((m) => ({ default: m.UsersPage })),
)
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)

function PageLoader() {
  return (
    <div className="flex h-screen items-center justify-center">
      <Spinner size="lg" />
    </div>
  )
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>
}

const router = createBrowserRouter([
  // Rutas públicas
  {
    path: ROUTES.LOGIN,
    element: <Lazy><LoginPage /></Lazy>,
  },
  {
    path: ROUTES.REGISTER,
    element: <Lazy><RegisterPage /></Lazy>,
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
            element: <Lazy><EventsPage /></Lazy>,
          },
          // EVENT_CREATE debe ir antes que EVENT_DETAIL para que /nuevo no sea tratado como :id
          {
            path: ROUTES.EVENT_CREATE,
            element: <Lazy><EventFormPage /></Lazy>,
          },
          {
            path: ROUTES.EVENT_EDIT,
            element: <Lazy><EventFormPage /></Lazy>,
          },
          {
            path: ROUTES.EVENT_DETAIL,
            element: <Lazy><EventDetailPage /></Lazy>,
          },
          {
            path: ROUTES.MY_REGISTRATIONS,
            element: <Lazy><MyRegistrationsPage /></Lazy>,
          },
          {
            path: ROUTES.SPEAKERS,
            element: <Lazy><SpeakersPage /></Lazy>,
          },
          {
            path: ROUTES.USERS,
            element: <Lazy><UsersPage /></Lazy>,
          },
          {
            path: ROUTES.PROFILE,
            element: <Lazy><ProfilePage /></Lazy>,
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
