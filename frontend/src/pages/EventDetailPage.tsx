import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useEvent } from '@/hooks/useEvent'
import { useRegistration } from '@/hooks/useRegistration'
import { useSessions, SESSIONS_QUERY_KEY } from '@/hooks/useSessions'
import { useSpeakers } from '@/hooks/useSpeakers'
import { useDeleteEvent } from '@/hooks/useEventMutations'
import { useAuthStore } from '@/store/auth.store'
import { EventStatusBadge } from '@/components/events'
import { SessionFormModal } from '@/components/events/SessionFormModal'
import { AttendeesModal } from '@/components/events/AttendeesModal'
import { Button, Spinner } from '@/components/ui'
import { sessionService } from '@/services'
import { formatDateTime, parseTags } from '@/lib/utils'
import { EventStatus, UserRole } from '@/types'
import { ROUTES, getEventEditPath } from '@/constants'
import { getErrorMessage } from '@/services/http'
import type { SessionResponse, SessionCreate, SessionUpdate } from '@/types'

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)

  const queryClient = useQueryClient()
  const { data: event, isLoading, isError } = useEvent(id!)
  const { data: sessions = [] } = useSessions(id!)
  const { data: speakers = [] } = useSpeakers()
  const { register, cancel, isRegistering, isCancelling } = useRegistration(id!)
  const deleteEvent = useDeleteEvent()

  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<SessionResponse | undefined>()
  const [attendeesOpen, setAttendeesOpen] = useState(false)
  const [sessionPending, setSessionPending] = useState(false)

  const invalidateSessions = () => {
    void queryClient.invalidateQueries({ queryKey: [SESSIONS_QUERY_KEY, id] })
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-20" role="status">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !event) {
    return (
      <div className="rounded-md bg-red-50 p-6 text-center">
        <p className="text-red-700">{t('events.notFound')}</p>
        <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.EVENTS)} className="mt-4">
          ← {t('common.back')}
        </Button>
      </div>
    )
  }

  const isAsistente = user?.role === UserRole.ASISTENTE
  const isAdminOrPromotor = user?.role === UserRole.ADMIN || user?.role === UserRole.PROMOTOR
  const isOwner = event.organizer_id === user?.id
  const canManage = user?.role === UserRole.ADMIN || (user?.role === UserRole.PROMOTOR && isOwner)

  const canRegister = event.status === EventStatus.PUBLISHED && event.available_capacity > 0
  const tags = parseTags(event.tags)

  const handleDeleteEvent = () => {
    if (window.confirm(t('events.deleteConfirm'))) {
      deleteEvent.mutate(event.id)
    }
  }

  const openCreateSession = () => {
    setEditingSession(undefined)
    setSessionModalOpen(true)
  }

  const openEditSession = (session: SessionResponse) => {
    setEditingSession(session)
    setSessionModalOpen(true)
  }

  const handleSessionSubmit = async (data: SessionCreate) => {
    if (!id) return
    setSessionPending(true)
    try {
      if (editingSession) {
        await sessionService.update(id, editingSession.id, data as SessionUpdate)
        toast.success(t('sessions.updateSuccess'))
      } else {
        await sessionService.create(id, data)
        toast.success(t('sessions.createSuccess'))
      }
      invalidateSessions()
      setSessionModalOpen(false)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSessionPending(false)
    }
  }

  const handleDeleteSession = (sessionId: string) => {
    if (window.confirm(t('sessions.deleteConfirm'))) {
      sessionService
        .delete(id!, sessionId)
        .then(() => {
          toast.success(t('sessions.deleteSuccess'))
          invalidateSessions()
        })
        .catch((err) => toast.error(getErrorMessage(err)))
    }
  }

  const isSessionPending = sessionPending

  return (
    <div className="mx-auto max-w-3xl">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-4">
        ← {t('common.back')}
      </Button>

      <div className="rounded-xl bg-white p-8 shadow-sm">
        {event.image_url && (
          <img
            src={event.image_url}
            alt={event.title}
            className="mb-6 h-56 w-full rounded-lg object-cover"
          />
        )}

        <div className="mb-4 flex items-start justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
          <EventStatusBadge status={event.status} />
        </div>

        {event.description && (
          <p className="mb-6 leading-relaxed text-gray-600">{event.description}</p>
        )}

        <dl className="mb-6 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.location')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{event.location}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.startDate')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDateTime(event.start_date)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.endDate')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">{formatDateTime(event.end_date)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {t('events.capacity')}
            </dt>
            <dd className="mt-1 text-sm text-gray-900">
              {event.current_registrations} / {event.max_capacity}
              <span className="ml-2 text-gray-500">
                ({event.available_capacity} {t('events.available')})
              </span>
            </dd>
          </div>
        </dl>

        {tags.length > 0 && (
          <ul className="mb-6 flex flex-wrap gap-1.5" aria-label={t('events.tags')}>
            {tags.map((tag) => (
              <li key={tag} className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">
                {tag}
              </li>
            ))}
          </ul>
        )}

        {/* Acciones ASISTENTE */}
        {isAsistente && (
          <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
            {canRegister && (
              <Button onClick={() => register()} loading={isRegistering}>
                {t('events.register')}
              </Button>
            )}
            <Button variant="secondary" onClick={() => cancel()} loading={isCancelling}>
              {t('events.cancelRegistration')}
            </Button>
          </div>
        )}

        {/* Acciones ADMIN / PROMOTOR */}
        {canManage && (
          <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
            <Button variant="secondary" onClick={() => navigate(getEventEditPath(event.id))}>
              {t('events.edit')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setAttendeesOpen(true)}
            >
              {t('events.attendees')} ({event.current_registrations})
            </Button>
            {event.status === EventStatus.DRAFT && (
              <Button
                onClick={() => {
                  // Publicar directamente via update
                  navigate(getEventEditPath(event.id))
                }}
                variant="secondary"
              >
                {t('events.publish')}
              </Button>
            )}
            <Button
              variant="danger"
              loading={deleteEvent.isPending}
              onClick={handleDeleteEvent}
            >
              {t('events.delete')}
            </Button>
          </div>
        )}

        {/* Publicar/Cancelar directo para Admin sin ir al form */}
        {isAdminOrPromotor && !canManage && (
          <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
            <Button
              variant="secondary"
              onClick={() => setAttendeesOpen(true)}
            >
              {t('events.attendees')} ({event.current_registrations})
            </Button>
          </div>
        )}
      </div>

      {/* Sesiones del evento */}
      <section className="mt-6 rounded-xl bg-white p-8 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{t('sessions.title')}</h2>
          {canManage && (
            <Button size="sm" onClick={openCreateSession}>
              + {t('sessions.create')}
            </Button>
          )}
        </div>

        {sessions.length === 0 ? (
          <p className="text-sm text-gray-500">{t('sessions.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {sessions.map((session) => {
              const speakerName = session.speaker_id
                ? speakers.find((s) => s.id === session.speaker_id)?.name
                : null

              return (
                <li
                  key={session.id}
                  className="rounded-lg border border-gray-100 bg-gray-50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium text-gray-900">{session.title}</h3>
                      {session.room && (
                        <span className="text-xs text-gray-500">
                          {t('sessions.room')}: {session.room}
                        </span>
                      )}
                      {session.description && (
                        <p className="mt-1 text-sm text-gray-600">{session.description}</p>
                      )}
                      <p className="mt-2 text-xs text-gray-500">
                        {formatDateTime(session.start_time)} → {formatDateTime(session.end_time)}
                      </p>
                      {speakerName && (
                        <p className="mt-1 text-xs text-blue-600">
                          {t('sessions.speaker')}: {speakerName}
                        </p>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex shrink-0 gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditSession(session)}
                        >
                          {t('common.edit')}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={sessionPending}
                          onClick={() => handleDeleteSession(session.id)}
                        >
                          {t('common.delete')}
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <SessionFormModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        onSubmit={handleSessionSubmit}
        isPending={isSessionPending}
        session={editingSession}
        speakers={speakers}
      />

      <AttendeesModal
        open={attendeesOpen}
        onClose={() => setAttendeesOpen(false)}
        eventId={event.id}
        eventTitle={event.title}
      />
    </div>
  )
}
