import { NavLink, Outlet } from 'react-router-dom'
import { UserMenu } from '../../shared/auth/UserMenu.tsx'
import { useAuth } from '../../shared/auth/useAuth.ts'
import { ThemeSwitcher } from '../../shared/theme/ThemeSwitcher.tsx'
import { BrandMark } from '../../shared/ui/BrandMark.tsx'
import '../../styles/admin.css'

interface AdminTab {
  readonly to: string
  readonly label: string
  readonly icon: string
  readonly permission: string
  readonly end?: boolean
}

const ADMIN_TABS: readonly AdminTab[] = [
  {
    to: '/admin',
    label: 'Resumen',
    icon: 'bi-speedometer2',
    permission: 'analytics:view_global',
    end: true,
  },
  {
    to: '/admin/usuarios',
    label: 'Usuarios',
    icon: 'bi-people',
    permission: 'users:read',
  },
  {
    to: '/admin/auditoria',
    label: 'Auditoría',
    icon: 'bi-journal-text',
    permission: 'audit:read',
  },
]

/** Panel de administración: pestañas filtradas por permisos RBAC. */
export function AdminLayout() {
  const { hasPermission } = useAuth()
  const tabs = ADMIN_TABS.filter((tab) => hasPermission(tab.permission))

  return (
    <div className="app-shell admin-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <BrandMark />
          <nav className="app-nav" aria-label="Secciones de administración">
            <NavLink
              to="/app"
              className="app-nav__link"
            >
              <i className="bi bi-arrow-left" aria-hidden="true"></i>
              <span>Mis proyectos</span>
            </NavLink>
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `app-nav__link${isActive ? ' is-active' : ''}`
                }
              >
                <i className={`bi ${tab.icon}`} aria-hidden="true"></i>
                <span>{tab.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="app-header__actions">
            <ThemeSwitcher variant="compact" />
            <UserMenu />
          </div>
        </div>
      </header>

      <main id="admin-contenido" className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
