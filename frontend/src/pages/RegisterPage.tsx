import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { OAuthButtons } from '../shared/auth/OAuthButtons.tsx'
import {
  EMAIL_PATTERN,
  authErrorMessage,
  authPathWithNext,
} from '../shared/auth/authFormUtils.ts'
import { safeNextPath } from '../shared/auth/authClient.ts'
import { useAuth } from '../shared/auth/useAuth.ts'

interface RegisterFieldErrors {
  fullName?: string
  email?: string
  identifier?: string
  password?: string
  confirmPassword?: string
}

function validateRegister(input: {
  fullName: string
  email: string
  identifier: string
  password: string
  confirmPassword: string
}): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {}
  if (!input.fullName.trim()) {
    errors.fullName = 'Escribe tu nombre completo.'
  } else if (input.fullName.trim().length > 120) {
    errors.fullName = 'El nombre no puede superar 120 caracteres.'
  }
  if (!input.email.trim()) {
    errors.email = 'Ingresa tu correo electrónico.'
  } else if (!EMAIL_PATTERN.test(input.email.trim())) {
    errors.email = 'Ingresa un correo electrónico válido (ej. ana@ejemplo.com).'
  }
  if (input.identifier.trim()) {
    if (/\s/.test(input.identifier.trim())) {
      errors.identifier = 'El identificador no puede contener espacios.'
    } else if (input.identifier.trim().length > 60) {
      errors.identifier = 'El identificador no puede superar 60 caracteres.'
    }
  }
  if (input.password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.'
  } else if (input.password.length > 128) {
    errors.password = 'La contraseña no puede superar 128 caracteres.'
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Las contraseñas no coinciden.'
  }
  return errors
}

export function RegisterPage() {
  const { register, status } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNextPath(searchParams.get('next'))

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated') {
    return <Navigate to={next} replace />
  }

  function clearFieldError(field: keyof RegisterFieldErrors) {
    setFieldErrors((current) => {
      if (!current[field]) {
        return current
      }
      const { [field]: _removed, ...rest } = current
      return rest
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) {
      return
    }
    const values = {
      fullName: fullName.trim(),
      email: email.trim(),
      identifier: identifier.trim(),
      password,
      confirmPassword,
    }
    const errors = validateRegister(values)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setError('Revisa los campos marcados antes de continuar.')
      return
    }
    setFieldErrors({})
    setError(null)
    setSubmitting(true)
    try {
      await register({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        ...(values.identifier ? { identifier: values.identifier } : {}),
      })
      navigate(next, { replace: true })
    } catch (caught) {
      setError(
        authErrorMessage(caught, 'No se pudo crear la cuenta. Inténtalo de nuevo.'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const hasErrors = Object.keys(fieldErrors).length > 0

  return (
    <div className="auth-page">
      <header className="auth-card__header">
        <span className="auth-card__eyebrow">Cuenta gratuita</span>
        <h1 className="auth-card__title">Crea tu cuenta</h1>
        <p className="auth-card__subtitle">
          Empieza a diagramar en menos de un minuto. Sin tarjeta ni pruebas de pago.
        </p>
      </header>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="auth-alert auth-alert--error" role="alert" id="register-error">
            <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}

        <div className="auth-field">
          <label className="auth-label" htmlFor="register-name">
            Nombre completo
          </label>
          <input
            id="register-name"
            name="fullName"
            type="text"
            className="form-control auth-input"
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value)
              clearFieldError('fullName')
            }}
            placeholder="Ana Torres"
            autoComplete="name"
            autoFocus
            maxLength={120}
            aria-invalid={fieldErrors.fullName ? true : undefined}
            aria-describedby={fieldErrors.fullName ? 'register-name-error' : undefined}
            disabled={submitting}
          />
          {fieldErrors.fullName && (
            <p className="auth-field__error" id="register-name-error">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="register-email">
            Correo electrónico
          </label>
          <input
            id="register-email"
            name="email"
            type="email"
            className="form-control auth-input"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              clearFieldError('email')
            }}
            placeholder="ana@ejemplo.com"
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
            disabled={submitting}
          />
          {fieldErrors.email && (
            <p className="auth-field__error" id="register-email-error">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="register-identifier">
            Identificador o DNI <span className="auth-label__optional">(opcional)</span>
          </label>
          <input
            id="register-identifier"
            name="identifier"
            type="text"
            className="form-control auth-input"
            value={identifier}
            onChange={(event) => {
              setIdentifier(event.target.value)
              clearFieldError('identifier')
            }}
            placeholder="12345678"
            autoComplete="off"
            maxLength={60}
            aria-invalid={fieldErrors.identifier ? true : undefined}
            aria-describedby={
              fieldErrors.identifier
                ? 'register-identifier-error'
                : 'register-identifier-hint'
            }
            disabled={submitting}
          />
          {fieldErrors.identifier ? (
            <p className="auth-field__error" id="register-identifier-error">
              {fieldErrors.identifier}
            </p>
          ) : (
            <p className="auth-field__hint" id="register-identifier-hint">
              Te permitirá iniciar sesión sin recordar tu correo.
            </p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="register-password">
            Contraseña
          </label>
          <div className="auth-input-wrap">
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="form-control auth-input auth-input--with-action"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                clearFieldError('password')
              }}
              placeholder="Mínimo 8 caracteres"
              autoComplete="new-password"
              maxLength={128}
              aria-invalid={fieldErrors.password ? true : undefined}
              aria-describedby={
                fieldErrors.password ? 'register-password-error' : 'register-password-hint'
              }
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
          {fieldErrors.password ? (
            <p className="auth-field__error" id="register-password-error">
              {fieldErrors.password}
            </p>
          ) : (
            <p className="auth-field__hint" id="register-password-hint">
              Usa al menos 8 caracteres; mejor si mezclas letras y números.
            </p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="register-confirm">
            Repite la contraseña
          </label>
          <input
            id="register-confirm"
            name="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            className="form-control auth-input"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value)
              clearFieldError('confirmPassword')
            }}
            placeholder="Escríbela de nuevo"
            autoComplete="new-password"
            maxLength={128}
            aria-invalid={fieldErrors.confirmPassword ? true : undefined}
            aria-describedby={
              fieldErrors.confirmPassword ? 'register-confirm-error' : undefined
            }
            disabled={submitting}
          />
          {fieldErrors.confirmPassword && (
            <p className="auth-field__error" id="register-confirm-error">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="btn btn-primary auth-submit"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <span className="spinner-border spinner-border-sm" aria-hidden="true"></span>
              Creando cuenta…
            </>
          ) : (
            'Crear cuenta gratis'
          )}
        </button>
        {hasErrors && (
          <p className="auth-form__footnote" role="status">
            Corrige los campos indicados para continuar.
          </p>
        )}
      </form>

      <OAuthButtons next={next} />

      <p className="auth-switch">
        ¿Ya tienes cuenta?{' '}
        <Link to={authPathWithNext('/login', next)} className="auth-link auth-link--strong">
          Inicia sesión
        </Link>
      </p>
    </div>
  )
}
