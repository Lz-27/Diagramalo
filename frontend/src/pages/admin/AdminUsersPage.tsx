import { useEffect, useState } from 'react'
import {
  fetchAdminUsers,
  updateAdminUser,
  type AuthUser,
} from '../../shared/auth/authClient.ts'
import { authErrorMessage, roleLabel } from '../../shared/auth/authFormUtils.ts'
import { useAuth } from '../../shared/auth/useAuth.ts'

const ROLE_OPTIONS = ['user', 'admin', 'superadmin'] as const
const PLAN_OPTIONS = ['free', 'premium'] as const
const PLAN_STATUS_OPTIONS = ['active', 'trial', 'expired', 'cancelled'] as const

const ROLE_LABELS: Readonly<Record<string, string>> = {
  user: 'Usuario',
  admin: 'Administrador',
  superadmin: 'Administrador supremo',
}

const PLAN_LABELS: Readonly<Record<string, string>> = {
  free: 'Free',
  premium: 'Premium',
}

const STATUS_LABELS: Readonly<Record<string, string>> = {
  active: 'Activo',
  trial: 'En prueba',
  expired: 'Vencido',
  cancelled: 'Cancelado',
}

/** Listado de cuentas con edición de rol y plan para quien tenga `users:manage_roles`. */
export function AdminUsersPage() {
  const { hasPermission, user: actor } = useAuth()
  const canManage = hasPermission('users:manage_roles')

  const [users, setUsers] = useState<AuthUser[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [savingId, setSavingId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchAdminUsers()
      .then((result) => {
        if (!cancelled) {
          setUsers(result)
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setError(
            authErrorMessage(caught, 'No se pudo cargar el listado de usuarios.'),
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function handleSave(user: AuthUser) {
    if (savingId !== null) {
      return
    }
    setSavingId(user.id)
    setFeedback(null)
    try {
      const updated = await updateAdminUser(user.id, {
        role: user.role,
        planTier: user.planTier,
        planStatus: user.planStatus,
      })
      setUsers((current) =>
        current
          ? current.map((candidate) => (candidate.id === updated.id ? updated : candidate))
          : current,
      )
      setFeedback({ tone: 'success', text: `Usuario ${updated.email} actualizado.` })
    } catch (caught) {
      setFeedback({
        tone: 'error',
        text: authErrorMessage(caught, 'No se pudo actualizar el usuario.'),
      })
    } finally {
      setSavingId(null)
    }
  }

  function patchLocal(userId: number, patch: Partial<AuthUser>) {
    setUsers((current) =>
      current
        ? current.map((candidate) =>
            candidate.id === userId ? { ...candidate, ...patch } : candidate,
          )
        : current,
    )
  }

  return (
    <div className="app-page admin-page">
      <section className="app-hero" aria-labelledby="admin-users-title">
        <div>
          <span className="app-eyebrow">Administración</span>
          <h1 className="app-title" id="admin-users-title">
            Usuarios
          </h1>
          <p className="app-lead">
            Consulta las cuentas registradas y ajusta su rol o plan cuando tengas
            permiso de gestión.
          </p>
        </div>
      </section>

      {feedback && (
        <div
          className={`app-alert app-alert--${feedback.tone}`}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
        >
          <i
            className={`bi ${
              feedback.tone === 'error' ? 'bi-exclamation-triangle' : 'bi-check-circle'
            }`}
            aria-hidden="true"
          ></i>
          <span>{feedback.text}</span>
        </div>
      )}

      {error && (
        <div className="app-alert app-alert--error" role="alert">
          <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{error}</span>
        </div>
      )}

      {users === null && !error && (
        <div className="admin-status" role="status" aria-live="polite">
          <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
          <span>Cargando usuarios…</span>
        </div>
      )}

      {users !== null && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <caption className="visually-hidden">
              Cuentas registradas en Diagramalo con su rol, plan y estado
            </caption>
            <thead>
              <tr>
                <th scope="col">Usuario</th>
                <th scope="col">Rol</th>
                <th scope="col">Plan</th>
                <th scope="col">Estado</th>
                {canManage && <th scope="col">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const isSelf = actor?.id === user.id
                const isSaving = savingId === user.id
                const locked = !canManage || isSaving
                return (
                  <tr key={user.id}>
                    <th scope="row">
                      <span className="admin-table__name">{user.fullName}</span>
                      <span className="admin-table__email">{user.email}</span>
                      {isSelf && <span className="admin-table__self">Tú</span>}
                    </th>
                    <td>
                      {canManage ? (
                        <select
                          className="form-select admin-table__select"
                          aria-label={`Rol de ${user.email}`}
                          value={user.role}
                          disabled={locked}
                          onChange={(event) =>
                            patchLocal(user.id, { role: event.target.value })
                          }
                        >
                          {ROLE_OPTIONS.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role] ?? role}
                            </option>
                          ))}
                        </select>
                      ) : (
                        roleLabel(user.role)
                      )}
                    </td>
                    <td>
                      {canManage ? (
                        <select
                          className="form-select admin-table__select"
                          aria-label={`Plan de ${user.email}`}
                          value={user.planTier}
                          disabled={locked}
                          onChange={(event) =>
                            patchLocal(user.id, { planTier: event.target.value })
                          }
                        >
                          {PLAN_OPTIONS.map((plan) => (
                            <option key={plan} value={plan}>
                              {PLAN_LABELS[plan] ?? plan}
                            </option>
                          ))}
                        </select>
                      ) : (
                        user.planTier
                      )}
                    </td>
                    <td>
                      {canManage ? (
                        <select
                          className="form-select admin-table__select"
                          aria-label={`Estado del plan de ${user.email}`}
                          value={user.planStatus}
                          disabled={locked}
                          onChange={(event) =>
                            patchLocal(user.id, { planStatus: event.target.value })
                          }
                        >
                          {PLAN_STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {STATUS_LABELS[status] ?? status}
                            </option>
                          ))}
                        </select>
                      ) : (
                        user.planStatus
                      )}
                    </td>
                    {canManage && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-primary admin-table__save"
                          disabled={locked || isSelf}
                          title={
                            isSelf
                              ? 'No puedes cambiar tu propio rol desde aquí'
                              : 'Guardar cambios del usuario'
                          }
                          onClick={() => void handleSave(user)}
                        >
                          {isSaving ? 'Guardando…' : 'Guardar'}
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
