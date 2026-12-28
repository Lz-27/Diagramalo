import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authErrorMessage } from '../shared/auth/authFormUtils.ts'
import { safeNextPath } from '../shared/auth/authClient.ts'
import { useAuth } from '../shared/auth/useAuth.ts'

/** Destino intermedio del flujo OAuth: canjea el código de un solo uso. */
export function OAuthCallbackPage() {
  const { completeOAuth } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const code = searchParams.get('code')
  const next = safeNextPath(searchParams.get('next'))
  const startedRef = useRef(false)

  const [error, setError] = useState<string | null>(() =>
    code ? null : 'Falta el código de autorización OAuth en la dirección.',
  )
  const [finishing, setFinishing] = useState<boolean>(() => Boolean(code))

  useEffect(() => {
    if (!code || startedRef.current) {
      return
    }
    startedRef.current = true
    let cancelled = false
    completeOAuth(code)
      .then((result) => {
        if (cancelled) {
          return
        }
        navigate(safeNextPath(result.next || next), { replace: true })
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return
        }
        setError(
          authErrorMessage(
            caught,
            'No se pudo completar el inicio de sesión con OAuth. Inténtalo de nuevo.',
          ),
        )
        setFinishing(false)
      })
    return () => {
      cancelled = true
    }
  }, [code, completeOAuth, navigate, next])

  return (
    <div className="auth-page">
      <header className="auth-card__header">
        <span className="auth-card__eyebrow">Acceso con OAuth</span>
        <h1 className="auth-card__title">
          {finishing ? 'Completando tu sesión…' : 'No se pudo iniciar sesión'}
        </h1>
      </header>

      {finishing && !error && (
        <div className="auth-alert auth-alert--info" role="status" aria-live="polite">
          <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
          <span>Estamos validando tu cuenta con el proveedor. Un instante…</span>
        </div>
      )}

      {error && (
        <div className="auth-alert auth-alert--error" role="alert">
          <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{error}</span>
        </div>
      )}

      {error && (
        <p className="auth-switch">
          <Link to="/login" className="auth-link auth-link--strong">
            Volver a iniciar sesión
          </Link>
        </p>
      )}
    </div>
  )
}
