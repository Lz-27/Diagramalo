import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  planLabel,
  planStatusLabel,
  roleLabel,
  userInitials,
} from './authFormUtils.ts'
import { useAuth } from './useAuth.ts'
import '../../styles/user-menu.css'

export interface UserMenuProps {
  className?: string
}

/**
 * Menú de usuario reutilizable (portada, dashboard y TopBar del editor):
 * resumen de cuenta, accesos a proyectos/perfil/administración y cierre de sesión.
 */
export function UserMenu({ className = '' }: UserMenuProps) {
  const { user, logout, hasPermission } = useAuth()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) {
      return
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (!user) {
    return null
  }

  const close = () => setOpen(false)

  const handleLogout = () => {
    close()
    logout()
    // Recarga completa a la portada: evita que ProtectedRoute redirija a
    // /login?next=... y limpia cualquier estado en memoria del editor.
    window.location.assign('/')
  }

  return (
    <div className={`user-menu ${className}`.trim()} ref={rootRef}>
      <button
        type="button"
        className="user-menu__trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="user-menu__avatar" aria-hidden="true">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" />
          ) : (
            userInitials(user.fullName)
          )}
        </span>
        <span className="user-menu__identity">
          <span className="user-menu__name">{user.fullName}</span>
          <span className="user-menu__role">{roleLabel(user.role)}</span>
        </span>
        <i
          className={`bi bi-chevron-${open ? 'up' : 'down'} user-menu__chevron`}
          aria-hidden="true"
        ></i>
      </button>

      {open && (
        <div className="user-menu__panel" role="menu" id={menuId} aria-label="Menú de usuario">
          <div className="user-menu__summary">
            <span className="user-menu__summary-name">{user.fullName}</span>
            <span className="user-menu__summary-email">{user.email}</span>
            <span className="user-menu__badges">
              <span className="user-menu__badge">{roleLabel(user.role)}</span>
              <span className="user-menu__badge user-menu__badge--plan">
                {planLabel(user.planTier)}
              </span>
              <span className="user-menu__badge user-menu__badge--status">
                {planStatusLabel(user.planStatus)}
              </span>
            </span>
          </div>
          <div className="user-menu__divider" role="separator"></div>
          <Link role="menuitem" to="/app" className="user-menu__item" onClick={close}>
            <i className="bi bi-grid-1x2" aria-hidden="true"></i>
            Mis proyectos
          </Link>
          <Link
            role="menuitem"
            to="/app/perfil"
            className="user-menu__item"
            onClick={close}
          >
            <i className="bi bi-person-circle" aria-hidden="true"></i>
            Mi perfil
          </Link>
          {hasPermission('users:read') && (
            <Link role="menuitem" to="/admin" className="user-menu__item" onClick={close}>
              <i className="bi bi-shield-lock" aria-hidden="true"></i>
              Administración
            </Link>
          )}
          <div className="user-menu__divider" role="separator"></div>
          <button
            type="button"
            role="menuitem"
            className="user-menu__item user-menu__item--danger"
            onClick={handleLogout}
          >
            <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}
