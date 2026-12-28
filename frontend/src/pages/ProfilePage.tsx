import { useState, type FormEvent } from 'react'
import {
  authErrorMessage,
  planLabel,
  planStatusLabel,
  roleLabel,
  userInitials,
} from '../shared/auth/authFormUtils.ts'
import { useAuth } from '../shared/auth/useAuth.ts'
import { isUiTheme } from '../shared/theme/appearance.ts'
import { useAppearance } from '../shared/theme/useAppearance.ts'
import { formatAccountDate } from './dashboardUtils.ts'

interface ProfileFeedback {
  tone: 'success' | 'error'
  text: string
}

export function ProfilePage() {
  const { user, updateProfile, changePassword } = useAuth()
  const { theme, setTheme, options } = useAppearance()

  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [identifier, setIdentifier] = useState(user?.identifier ?? '')
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileFeedback, setProfileFeedback] = useState<ProfileFeedback | null>(null)
  const [savingTheme, setSavingTheme] = useState(false)
  const [themeFeedback, setThemeFeedback] = useState<ProfileFeedback | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState<ProfileFeedback | null>(null)

  if (!user) {
    return null
  }

  const activeTheme = options.find((option) => option.id === theme)

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingProfile) {
      return
    }
    const trimmedName = fullName.trim()
    const trimmedIdentifier = identifier.trim()
    if (!trimmedName) {
      setProfileFeedback({ tone: 'error', text: 'El nombre completo no puede estar vacío.' })
      return
    }
    if (/\s/.test(trimmedIdentifier) || trimmedIdentifier.length > 60) {
      setProfileFeedback({
        tone: 'error',
        text: 'El identificador no puede contener espacios ni superar 60 caracteres.',
      })
      return
    }
    setSavingProfile(true)
    setProfileFeedback(null)
    try {
      await updateProfile({
        fullName: trimmedName,
        identifier: trimmedIdentifier,
        avatarUrl: avatarUrl.trim(),
      })
      setProfileFeedback({ tone: 'success', text: 'Perfil actualizado correctamente.' })
    } catch (caught) {
      setProfileFeedback({
        tone: 'error',
        text: authErrorMessage(caught, 'No se pudo guardar el perfil. Inténtalo de nuevo.'),
      })
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleThemeChange(nextValue: string) {
    if (!isUiTheme(nextValue) || nextValue === theme || savingTheme) {
      return
    }
    setTheme(nextValue)
    setSavingTheme(true)
    setThemeFeedback(null)
    try {
      await updateProfile({ uiTheme: nextValue })
      setThemeFeedback({
        tone: 'success',
        text: 'Preferencia de apariencia guardada en tu cuenta.',
      })
    } catch (caught) {
      setThemeFeedback({
        tone: 'error',
        text: authErrorMessage(
          caught,
          'El tema se aplicó en este dispositivo, pero no se pudo guardar en tu cuenta.',
        ),
      })
    } finally {
      setSavingTheme(false)
    }
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingPassword) {
      return
    }
    if (!currentPassword) {
      setPasswordFeedback({ tone: 'error', text: 'Ingresa tu contraseña actual.' })
      return
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({
        tone: 'error',
        text: 'La nueva contraseña debe tener al menos 8 caracteres.',
      })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ tone: 'error', text: 'Las contraseñas no coinciden.' })
      return
    }
    setSavingPassword(true)
    setPasswordFeedback(null)
    try {
      const message = await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordFeedback({ tone: 'success', text: message })
    } catch (caught) {
      setPasswordFeedback({
        tone: 'error',
        text: authErrorMessage(caught, 'No se pudo cambiar la contraseña.'),
      })
    } finally {
      setSavingPassword(false)
    }
  }

  return (
    <div className="app-page">
      <section className="app-hero" aria-labelledby="profile-title">
        <div>
          <span className="app-eyebrow">Cuenta</span>
          <h1 className="app-title" id="profile-title">
            Mi perfil
          </h1>
          <p className="app-lead">
            Gestiona tus datos, tu apariencia y la seguridad de tu cuenta.
          </p>
        </div>
      </section>

      {user.mustChangePassword && (
        <div className="app-alert app-alert--warning" role="status">
          <i className="bi bi-shield-exclamation" aria-hidden="true"></i>
          <span>
            Tu cuenta usa una contraseña inicial. Cámbiala para proteger tu acceso.
          </span>
        </div>
      )}

      <div className="profile-layout">
        <aside className="profile-card profile-card--identity" aria-label="Resumen de cuenta">
          <div className="profile-avatar" aria-hidden="true">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" />
            ) : (
              <span>{userInitials(user.fullName)}</span>
            )}
          </div>
          <h2 className="profile-card__name">{user.fullName}</h2>
          <p className="profile-card__email">{user.email}</p>
          <dl className="profile-facts">
            <div>
              <dt>Rol</dt>
              <dd>{roleLabel(user.role)}</dd>
            </div>
            <div>
              <dt>Plan</dt>
              <dd>{planLabel(user.planTier)}</dd>
            </div>
            <div>
              <dt>Estado del plan</dt>
              <dd>{planStatusLabel(user.planStatus)}</dd>
            </div>
            <div>
              <dt>Identificador</dt>
              <dd>{user.identifier ?? 'Sin identificar'}</dd>
            </div>
            <div>
              <dt>Miembro desde</dt>
              <dd>{formatAccountDate(user.createdAt)}</dd>
            </div>
          </dl>
        </aside>

        <div className="profile-stack">
          <section className="profile-card" aria-labelledby="profile-data-title">
            <header className="profile-card__head">
              <h2 className="profile-card__title" id="profile-data-title">
                Datos personales
              </h2>
              <p className="profile-card__hint">
                Tu correo electrónico es el de acceso y no se puede cambiar aquí.
              </p>
            </header>
            <form className="profile-form" onSubmit={handleProfileSubmit} noValidate>
              {profileFeedback && (
                <div
                  className={`app-alert app-alert--${profileFeedback.tone}`}
                  role={profileFeedback.tone === 'error' ? 'alert' : 'status'}
                >
                  <i
                    className={`bi ${
                      profileFeedback.tone === 'error'
                        ? 'bi-exclamation-triangle'
                        : 'bi-check-circle'
                    }`}
                    aria-hidden="true"
                  ></i>
                  <span>{profileFeedback.text}</span>
                </div>
              )}
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-full-name">
                  Nombre completo
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  className="form-control"
                  value={fullName}
                  maxLength={120}
                  autoComplete="name"
                  onChange={(event) => setFullName(event.target.value)}
                  disabled={savingProfile}
                />
              </div>
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-identifier">
                  Identificador o DNI
                </label>
                <input
                  id="profile-identifier"
                  type="text"
                  className="form-control"
                  value={identifier}
                  maxLength={60}
                  autoComplete="off"
                  onChange={(event) => setIdentifier(event.target.value)}
                  disabled={savingProfile}
                />
              </div>
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-avatar-url">
                  URL de tu avatar <span className="profile-label__optional">(opcional)</span>
                </label>
                <input
                  id="profile-avatar-url"
                  type="url"
                  className="form-control"
                  value={avatarUrl}
                  maxLength={500}
                  placeholder="https://ejemplo.com/mi-foto.png"
                  autoComplete="photo"
                  onChange={(event) => setAvatarUrl(event.target.value)}
                  disabled={savingProfile}
                />
              </div>
              <div className="profile-form__actions">
                <button
                  type="submit"
                  className="btn btn-primary app-primary-btn"
                  disabled={savingProfile}
                >
                  {savingProfile ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </section>

          <section className="profile-card" aria-labelledby="profile-theme-title">
            <header className="profile-card__head">
              <h2 className="profile-card__title" id="profile-theme-title">
                Apariencia de la interfaz
              </h2>
              <p className="profile-card__hint">
                Se guarda en tu cuenta y se aplica en todos los dispositivos donde
                inicies sesión.
              </p>
            </header>
            {themeFeedback && (
              <div
                className={`app-alert app-alert--${themeFeedback.tone}`}
                role={themeFeedback.tone === 'error' ? 'alert' : 'status'}
              >
                <i
                  className={`bi ${
                    themeFeedback.tone === 'error'
                      ? 'bi-exclamation-triangle'
                      : 'bi-check-circle'
                  }`}
                  aria-hidden="true"
                ></i>
                <span>{themeFeedback.text}</span>
              </div>
            )}
            <div className="profile-theme-grid" role="radiogroup" aria-label="Tema de interfaz">
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={theme === option.id}
                  className={`profile-theme-option${theme === option.id ? ' is-active' : ''}`}
                  onClick={() => void handleThemeChange(option.id)}
                  disabled={savingTheme}
                >
                  <span className={`theme-swatch theme-swatch--${option.id}`} aria-hidden="true">
                    <i className={`bi ${option.icon}`}></i>
                  </span>
                  <span className="profile-theme-option__body">
                    <span className="profile-theme-option__label">{option.label}</span>
                    <span className="profile-theme-option__desc">{option.description}</span>
                  </span>
                  {theme === option.id && (
                    <i className="bi bi-check-circle-fill profile-theme-option__check" aria-hidden="true"></i>
                  )}
                </button>
              ))}
            </div>
            <p className="profile-theme-current">
              Tema actual: <strong>{activeTheme?.label ?? theme}</strong>
            </p>
          </section>

          <section className="profile-card" aria-labelledby="profile-password-title">
            <header className="profile-card__head">
              <h2 className="profile-card__title" id="profile-password-title">
                Cambiar contraseña
              </h2>
              <p className="profile-card__hint">
                Usa al menos 8 caracteres. Se cerrarán las sesiones con contraseñas
                anteriores.
              </p>
            </header>
            <form className="profile-form" onSubmit={handlePasswordSubmit} noValidate>
              {passwordFeedback && (
                <div
                  className={`app-alert app-alert--${passwordFeedback.tone}`}
                  role={passwordFeedback.tone === 'error' ? 'alert' : 'status'}
                >
                  <i
                    className={`bi ${
                      passwordFeedback.tone === 'error'
                        ? 'bi-exclamation-triangle'
                        : 'bi-check-circle'
                    }`}
                    aria-hidden="true"
                  ></i>
                  <span>{passwordFeedback.text}</span>
                </div>
              )}
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-current-password">
                  Contraseña actual
                </label>
                <input
                  id="profile-current-password"
                  type="password"
                  className="form-control"
                  value={currentPassword}
                  maxLength={128}
                  autoComplete="current-password"
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  disabled={savingPassword}
                />
              </div>
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-new-password">
                  Nueva contraseña
                </label>
                <input
                  id="profile-new-password"
                  type="password"
                  className="form-control"
                  value={newPassword}
                  maxLength={128}
                  autoComplete="new-password"
                  onChange={(event) => setNewPassword(event.target.value)}
                  disabled={savingPassword}
                />
              </div>
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-confirm-password">
                  Repite la nueva contraseña
                </label>
                <input
                  id="profile-confirm-password"
                  type="password"
                  className="form-control"
                  value={confirmPassword}
                  maxLength={128}
                  autoComplete="new-password"
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  disabled={savingPassword}
                />
              </div>
              <div className="profile-form__actions">
                <button
                  type="submit"
                  className="btn btn-primary app-primary-btn"
                  disabled={savingPassword}
                >
                  {savingPassword ? 'Actualizando…' : 'Cambiar contraseña'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}
