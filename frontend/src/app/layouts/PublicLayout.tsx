import { Link, Outlet } from 'react-router-dom'
import { UserMenu } from '../../shared/auth/UserMenu.tsx'
import { useAuth } from '../../shared/auth/useAuth.ts'
import { ThemeSwitcher } from '../../shared/theme/ThemeSwitcher.tsx'
import { BrandMark } from '../../shared/ui/BrandMark.tsx'
import '../../styles/public.css'

const NAV_LINKS = [
  { to: '/#herramientas', label: 'Herramientas' },
  { to: '/#diferenciadores', label: 'Por qué Diagramalo' },
  { to: '/#hoja-de-ruta', label: 'Hoja de ruta' },
  { to: '/plantillas', label: 'Plantillas' },
] as const

/** Marco público: cabecera fija, navegación, tema global y pie de página. */
export function PublicLayout() {
  const { status, user, isAuthenticated } = useAuth()
  const showSession = status === 'authenticated' && user !== null

  return (
    <div className="site-shell">
      <a className="skip-link" href="#contenido">
        Saltar al contenido principal
      </a>

      <header className="site-header">
        <div className="site-header__inner">
          <BrandMark />
          <nav className="site-nav" aria-label="Navegación principal">
            {NAV_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="site-nav__link">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="site-header__actions">
            {showSession ? (
              <>
                <Link to="/app" className="btn btn-primary site-header__cta">
                  <i className="bi bi-grid-1x2" aria-hidden="true"></i>
                  <span className="site-header__cta-label">Mis proyectos</span>
                </Link>
                <UserMenu />
              </>
            ) : (
              <>
                <Link to="/login" className="btn site-header__ghost">
                  Iniciar sesión
                </Link>
                <Link to="/registro" className="btn btn-primary site-header__cta">
                  Registrarse
                </Link>
              </>
            )}
            <ThemeSwitcher variant="compact" className="site-header__theme" />
          </div>
        </div>
      </header>

      <main id="contenido" className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <BrandMark />
            <p>
              Diagramas profesionales sin dibujar a mano. Gratis para estudiantes,
              docentes y equipos que documentan mejor.
            </p>
          </div>
          <nav className="site-footer__col" aria-label="Explorar la suite">
            <h2 className="site-footer__heading">Explorar</h2>
            <Link to="/#herramientas" className="site-footer__link">
              Herramientas
            </Link>
            <Link to="/plantillas" className="site-footer__link">
              Plantillas
            </Link>
            <Link to="/#diferenciadores" className="site-footer__link">
              Por qué Diagramalo
            </Link>
            <Link to="/#hoja-de-ruta" className="site-footer__link">
              Hoja de ruta
            </Link>
          </nav>
          <nav className="site-footer__col" aria-label="Acceso a la cuenta">
            <h2 className="site-footer__heading">Cuenta</h2>
            {isAuthenticated ? (
              <>
                <Link to="/app" className="site-footer__link">
                  Mis proyectos
                </Link>
                <Link to="/app/flujos" className="site-footer__link">
                  Editor de flujos
                </Link>
                <Link to="/app/perfil" className="site-footer__link">
                  Mi perfil
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="site-footer__link">
                  Iniciar sesión
                </Link>
                <Link to="/registro" className="site-footer__link">
                  Crear cuenta gratis
                </Link>
                <Link to="/recuperar" className="site-footer__link">
                  Recuperar acceso
                </Link>
              </>
            )}
          </nav>
          <div className="site-footer__col">
            <h2 className="site-footer__heading">Estado de la suite</h2>
            <p className="site-footer__note">
              Diagramas de Flujo ya están disponibles. Entity-Relationship Chen,
              UML y más herramientas están en camino.
            </p>
            <span className="site-footer__badge">Fase 1 · En línea</span>
          </div>
        </div>
        <div className="site-footer__bottom">
          <span>© 2026 Diagramalo · Suite gratuita de diagramación</span>
          <span>Hecho para documentar mejor, sin licencias caras.</span>
        </div>
      </footer>
    </div>
  )
}
