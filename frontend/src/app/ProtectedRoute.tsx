import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../shared/auth/useAuth.ts'
import { loginRedirectPath } from './routeUtils.ts'

/** Bloquea cualquier ruta protegida si no hay una sesión activa. */
export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="route-loading" role="status" aria-live="polite">
        <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
        <span>Comprobando sesión…</span>
      </div>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to={loginRedirectPath(location)} replace />
  }

  return <Outlet />
}
