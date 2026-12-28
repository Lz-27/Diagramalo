import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../../shared/auth/UserMenu.tsx'
import { useAuth } from '../../shared/auth/useAuth.ts'
import { ThemeSwitcher } from '../../shared/theme/ThemeSwitcher.tsx'
import { BrandMark } from '../../shared/ui/BrandMark.tsx'
import '../../styles/app-shell.css'

export interface AppLayoutProps {
  children?: ReactNode
}

const NAV_ITEMS = [
  { to: '/app', label: 'Mis proyectos', icon: 'bi-grid-1x2', end: true },
  { to: '/app/flujos', label: 'Editor de flujos', icon: 'bi-diagram-3', end: false },
  { to: '/app/perfil', label: 'Mi perfil', icon: 'bi-person-circle', end: false },
] as const

/** Marco de la zona privada: cabecera con navegación, tema global y cuenta. */
export function AppLayout({ children }: AppLayoutProps) {
  const { hasPermission } = useAuth()
  const canAdmin = hasPermission('users:read')

  return (
    <div className="app-shell">
      <a className="skip-link" href="#app-contenido">
        Saltar al contenido principal
      </a>

      <header className="app-header">
        <div className="app-header__inner">
          <BrandMark />
          <nav className="app-nav" aria-label="Navegación de la aplicación">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `app-nav__link${isActive ? ' is-active' : ''}`
                }
              >
                <i className={`bi ${item.icon}`} aria-hidden="true"></i>
                <span>{item.label}</span>
              </NavLink>
            ))}
            {canAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `app-nav__link${isActive ? ' is-active' : ''}`
                }
              >
                <i className="bi bi-shield-lock" aria-hidden="true"></i>
                <span>Administración</span>
              </NavLink>
            )}
          </nav>
          <div className="app-header__actions">
            <ThemeSwitcher variant="compact" />
            <UserMenu />
          </div>
        </div>
      </header>

      <main id="app-contenido" className="app-main">
        {children ?? <Outlet />}
      </main>
    </div>
  )
}
