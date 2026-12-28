import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authErrorMessage, authPathWithNext } from '../shared/auth/authFormUtils.ts'
import { safeNextPath } from '../shared/auth/authClient.ts'
import { useAuth } from '../shared/auth/useAuth.ts'

export function RecoverPage() {
  const { recover } = useAuth()
  const [searchParams] = useSearchParams()
  const next = safeNextPath(searchParams.get('next'))

  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) {
      return
    }
    const trimmed = identifier.trim()
    if (!trimmed) {
      setError('Ingresa el correo o identificador/DNI de tu cuenta.')
      return
    }
    setError(null)
    setMessage(null)
    setSubmitting(true)
    try {
      const result = await recover(trimmed)
      setMessage(result)
    } catch (caught) {
      setError(
        authErrorMessage(
          caught,
          'No se pudo enviar la solicitud de recuperación. Inténtalo de nuevo.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-card__header">
        <span className="auth-card__eyebrow">Recuperar acceso</span>
        <h1 className="auth-card__title">¿Olvidaste tu contraseña?</h1>
        <p className="auth-card__subtitle">
          Escribe tu correo o identificador/DNI y te indicaremos cómo recuperar tu
          cuenta.
        </p>
      </header>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert" id="recover-error">
            <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}
        {message && (
          <div className="auth-alert auth-alert--success" role="status" id="recover-success">
            <i className="bi bi-check-circle" aria-hidden="true"></i>
            <span>{message}</span>
          </div>
        )}

        <div className="auth-field">
          <label className="auth-label" htmlFor="recover-identifier">
            Correo o identificador/DNI
          </label>
          <input
            id="recover-identifier"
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
            aria-describedby={error || message ? 'recover-feedback' : undefined}
            disabled={submitting}
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
              Enviando…
            </>
          ) : (
            'Enviar instrucciones'
          )}
        </button>
        {(error || message) && (
          <span id="recover-feedback" className="visually-hidden" aria-live="polite">
            {error ?? message}
          </span>
        )}
      </form>

      <p className="auth-switch">
        <Link to={authPathWithNext('/login', next)} className="auth-link auth-link--strong">
          <i className="bi bi-arrow-left" aria-hidden="true"></i> Volver a iniciar sesión
        </Link>
      </p>
    </div>
  )
}
