import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { OAuthButtons } from '../shared/auth/OAuthButtons.tsx'
import {
  authErrorMessage,
  authPathWithNext,
  oauthErrorMessage,
} from '../shared/auth/authFormUtils.ts'
import { safeNextPath } from '../shared/auth/authClient.ts'
import { useAuth } from '../shared/auth/useAuth.ts'

export function LoginPage() {
  const { login, status } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNextPath(searchParams.get('next'))
  const oauthError = oauthErrorMessage(searchParams.get('oauthError'))

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') {
    return <Navigate to={next} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) {
      return
    }
    const trimmedIdentifier = identifier.trim()
    if (!trimmedIdentifier) {
      setError('Ingresa tu correo electrónico o tu identificador/DNI.')
      return
    }
    if (!password) {
      setError('Ingresa tu contraseña.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await login({ identifier: trimmedIdentifier, password })
      navigate(next, { replace: true })
    } catch (caught) {
      setError(authErrorMessage(caught, 'No se pudo iniciar sesión. Inténtalo de nuevo.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-card__header">
        <span className="auth-card__eyebrow">Bienvenido de vuelta</span>
        <h1 className="auth-card__title">Inicia sesión</h1>
        <p className="auth-card__subtitle">
          Entra con tu correo o tu identificador/DNI para abrir tus diagramas.
        </p>
      </header>

      {oauthError && (
        <div className="auth-alert auth-alert--error" role="alert">
          <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{oauthError}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert" id="login-error">
            <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}

        <div className="auth-field">
          <label className="auth-label" htmlFor="login-identifier">
            Correo o identificador/DNI
          </label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            className="form-control auth-input"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="ana@ejemplo.com o 12345678"
            autoComplete="username"
            autoFocus
            maxLength={254}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'login-error' : undefined}
            disabled={submitting}
          />
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="login-password">
            Contraseña
          </label>
          <div className="auth-input-wrap">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="form-control auth-input auth-input--with-action"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Tu contraseña"
              autoComplete="current-password"
              maxLength={128}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'login-error' : undefined}
              disabled={submitting}
            />
            <button
              type="button"
              className="auth-input-action"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={showPassword}
              title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              <i
                className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}
                aria-hidden="true"
              ></i>
            </button>
          </div>
        </div>

        <div className="auth-form__meta">
          <Link
            to={authPathWithNext('/recuperar', next)}
            className="auth-link"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
              Ingresando…
            </>
          ) : (
            'Iniciar sesión'
          )}
        </button>
      </form>

      <OAuthButtons next={next} />

      <p className="auth-switch">
        ¿Aún no tienes cuenta?{' '}
        <Link to={authPathWithNext('/registro', next)} className="auth-link auth-link--strong">
          Regístrate gratis
        </Link>
      </p>
    </div>
  )
}
