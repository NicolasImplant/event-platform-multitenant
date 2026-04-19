import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { useUsers, useCreateUser, useUpdateUser, useDeactivateUser } from '@/hooks/useUsers'
import { Button, Input, Select, Modal, EmptyState, Spinner } from '@/components/ui'
import { UserRole } from '@/types'
import { PAGINATION_DEFAULT_LIMIT } from '@/constants/api'
import type { UserResponse } from '@/types'

const createSchema = z.object({
  full_name: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  role: z.enum([UserRole.PROMOTOR, UserRole.ASISTENTE, UserRole.ADMIN]),
})

const editSchema = z.object({
  full_name: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email inválido'),
  role: z.enum([UserRole.PROMOTOR, UserRole.ASISTENTE, UserRole.ADMIN]),
})

type CreateFormValues = z.infer<typeof createSchema>
type EditFormValues = z.infer<typeof editSchema>

function UserFormModal({
  open,
  onClose,
  user,
}: {
  open: boolean
  onClose: () => void
  user?: UserResponse
}) {
  const { t } = useTranslation()
  const createUser = useCreateUser()
  const updateUser = useUpdateUser(user?.id ?? '')

  const roleOptions = [
    { value: UserRole.ADMIN, label: t('users.roles.admin') },
    { value: UserRole.PROMOTOR, label: t('users.roles.promotor') },
    { value: UserRole.ASISTENTE, label: t('users.roles.asistente') },
  ]

  const {
    register: registerCreate,
    handleSubmit: handleCreateSubmit,
    reset: resetCreate,
    formState: { errors: createErrors },
  } = useForm<CreateFormValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: UserRole.ASISTENTE },
  })

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    formState: { errors: editErrors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues: user
      ? { full_name: user.full_name, email: user.email, role: user.role }
      : {},
  })

  const onCreateSubmit = (values: CreateFormValues) => {
    createUser.mutate(values, {
      onSuccess: () => {
        resetCreate()
        onClose()
      },
    })
  }

  const onEditSubmit = (values: EditFormValues) => {
    updateUser.mutate(values, {
      onSuccess: () => {
        resetEdit()
        onClose()
      },
    })
  }

  const title = user ? t('users.edit') : t('users.create')

  return (
    <Modal open={open} onClose={onClose} title={title}>
      {user ? (
        <form onSubmit={handleEditSubmit(onEditSubmit)} className="flex flex-col gap-4" noValidate>
          <Input
            label={t('users.form.fullName')}
            error={editErrors.full_name?.message}
            required
            {...registerEdit('full_name')}
          />
          <Input
            label={t('users.form.email')}
            type="email"
            error={editErrors.email?.message}
            required
            {...registerEdit('email')}
          />
          <Select
            label={t('users.form.role')}
            options={roleOptions}
            error={editErrors.role?.message}
            required
            {...registerEdit('role')}
          />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={updateUser.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleCreateSubmit(onCreateSubmit)} className="flex flex-col gap-4" noValidate>
          <Input
            label={t('users.form.fullName')}
            error={createErrors.full_name?.message}
            required
            {...registerCreate('full_name')}
          />
          <Input
            label={t('users.form.email')}
            type="email"
            error={createErrors.email?.message}
            required
            {...registerCreate('email')}
          />
          <Input
            label={t('users.form.password')}
            type="password"
            hint={t('users.form.passwordHint')}
            error={createErrors.password?.message}
            required
            {...registerCreate('password')}
          />
          <Select
            label={t('users.form.role')}
            options={roleOptions}
            error={createErrors.role?.message}
            required
            {...registerCreate('role')}
          />
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <Button type="button" variant="secondary" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={createUser.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

const ROLE_BADGE: Record<string, string> = {
  admin: 'bg-purple-100 text-purple-700',
  promotor: 'bg-blue-100 text-blue-700',
  asistente: 'bg-gray-100 text-gray-700',
}

export function UsersPage() {
  const { t } = useTranslation()
  const [offset, setOffset] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<UserResponse | undefined>()
  const deactivateUser = useDeactivateUser()

  const { data, isLoading } = useUsers(offset, PAGINATION_DEFAULT_LIMIT)
  const users = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.ceil(total / PAGINATION_DEFAULT_LIMIT)
  const currentPage = Math.floor(offset / PAGINATION_DEFAULT_LIMIT) + 1

  const openCreate = () => {
    setEditing(undefined)
    setFormOpen(true)
  }

  const openEdit = (user: UserResponse) => {
    setEditing(user)
    setFormOpen(true)
  }

  const handleDeactivate = (user: UserResponse) => {
    if (window.confirm(t('users.deactivateConfirm'))) {
      deactivateUser.mutate(user.id)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{t('users.title')}</h1>
        <div className="flex items-center gap-3">
          {total > 0 && (
            <span className="text-sm text-gray-500">
              {t(`users.total_${total === 1 ? 'one' : 'other'}`, { count: total })}
            </span>
          )}
          <Button onClick={openCreate}>{t('users.create')}</Button>
        </div>
      </div>

      {isLoading && (
        <div className="flex justify-center py-12" role="status">
          <Spinner size="lg" />
        </div>
      )}

      {!isLoading && users.length === 0 && (
        <EmptyState title={t('users.empty')} description={t('users.emptyDescription')} />
      )}

      {users.length > 0 && (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-5 py-3">{t('users.form.fullName')}</th>
                <th className="px-5 py-3">{t('users.form.email')}</th>
                <th className="px-5 py-3">{t('users.form.role')}</th>
                <th className="px-5 py-3">Estado</th>
                <th className="px-5 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3 font-medium text-gray-900">{user.full_name}</td>
                  <td className="px-5 py-3 text-gray-600">{user.email}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ROLE_BADGE[user.role] ?? 'bg-gray-100 text-gray-600'}`}
                    >
                      {t(`users.roles.${user.role}`)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`text-xs font-semibold ${user.is_active ? 'text-green-600' : 'text-red-500'}`}
                    >
                      {user.is_active ? t('users.active') : t('users.inactive')}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => openEdit(user)}>
                        {t('common.edit')}
                      </Button>
                      {user.is_active && (
                        <Button
                          variant="danger"
                          size="sm"
                          loading={deactivateUser.isPending}
                          onClick={() => handleDeactivate(user)}
                        >
                          {t('common.deactivate')}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label={t('common.pagination')}>
          <Button
            variant="secondary"
            size="sm"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - PAGINATION_DEFAULT_LIMIT))}
          >
            ← {t('common.previous')}
          </Button>
          <span className="text-sm text-gray-600">
            {t('common.page', { current: currentPage, total: totalPages })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={offset + PAGINATION_DEFAULT_LIMIT >= total}
            onClick={() => setOffset(offset + PAGINATION_DEFAULT_LIMIT)}
          >
            {t('common.next')} →
          </Button>
        </nav>
      )}

      <UserFormModal open={formOpen} onClose={() => setFormOpen(false)} user={editing} />
    </div>
  )
}
