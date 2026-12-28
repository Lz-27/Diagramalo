import { useEffect, useState } from 'react'
import {
  fetchAdminOverview,
  type AdminOverview,
} from '../../shared/auth/authClient.ts'
import { authErrorMessage } from '../../shared/auth/authFormUtils.ts'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: AdminOverview }

/** Resumen de métricas globales (solo `analytics:view_global`). */
export function AdminOverviewPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetchAdminOverview()
      .then((data) => {
        if (!cancelled) {
          setState({ status: 'ready', data })
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setState({
            status: 'error',
            message: authErrorMessage(
              caught,
              'No se pudieron cargar las métricas de administración.',
            ),
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="app-page admin-page">
      <section className="app-hero" aria-labelledby="admin-overview-title">
        <div>
          <span className="app-eyebrow">Administración</span>
          <h1 className="app-title" id="admin-overview-title">
            Resumen global
          </h1>
          <p className="app-lead">
            Métricas base de cuentas, roles y planes registrados en esta instalación.
          </p>
        </div>
      </section>

      {state.status === 'loading' && (
        <div className="admin-status" role="status" aria-live="polite">
          <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
          <span>Cargando métricas…</span>
        </div>
      )}

      {state.status === 'error' && (
        <div className="app-alert app-alert--error" role="alert">
          <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{state.message}</span>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <dl className="admin-stats">
            <div className="admin-stat">
              <dt>Usuarios totales</dt>
              <dd>{state.data.stats.users}</dd>
            </div>
            {Object.entries(state.data.stats.byRole).map(([role, count]) => (
              <div key={`role-${role}`} className="admin-stat">
                <dt>Rol · {role}</dt>
                <dd>{count}</dd>
              </div>
            ))}
            {Object.entries(state.data.stats.byPlan).map(([plan, count]) => (
              <div key={`plan-${plan}`} className="admin-stat">
                <dt>Plan · {plan}</dt>
                <dd>{count}</dd>
              </div>
            ))}
          </dl>
          <p className="admin-note">
            <i className="bi bi-info-circle" aria-hidden="true"></i>
            {state.data.note}
          </p>
        </>
      )}
    </div>
  )
}
