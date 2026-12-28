import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../shared/auth/useAuth.ts'
import { canAccessWithPermission, loginRedirectPath } from './routeUtils.ts'

export interface RoleRouteProps {
  /** Permiso RBAC mínimo exigido para entrar, p. ej. `users:read`. */
  permission: string
  /** Contenido a proteger; si se omite se renderiza el `<Outlet />`. */
  children?: ReactNode
}

/** Restringe /admin/* y vistas sensibles según rol y permisos RBAC. */
export function RoleRoute({ permission, children }: RoleRouteProps) {
  const { status, user, hasPermission } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
        <span>Comprobando permisos…</span>
      </div>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to={loginRedirectPath(location)} replace />
  }

  if (!canAccessWithPermission(user, permission) || !hasPermission(permission)) {
    return (
      <section className="forbidden-panel" role="alert" aria-live="assertive">
        <span className="forbidden-panel__icon" aria-hidden="true">
          <i className="bi bi-shield-lock"></i>
        </span>
        <h1 className="forbidden-panel__title">Acceso restringido</h1>
        <p className="forbidden-panel__text">
          Tu cuenta no tiene el permiso <code>{permission}</code> necesario para
          ver esta sección. Si crees que es un error, contacta con administración.
        </p>
        <a className="btn btn-primary" href="/app">
          Volver a mis proyectos
        </a>
      </section>
    )
  }

  return <>{children ?? <Outlet />}</>
}
