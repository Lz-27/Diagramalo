import { Link, Outlet } from 'react-router-dom'
import { ThemeSwitcher } from '../../shared/theme/ThemeSwitcher.tsx'
import { BrandMark } from '../../shared/ui/BrandMark.tsx'
import '../../styles/auth.css'

/** Marco común de las páginas de acceso: marca, tema global y tarjeta. */
export function AuthLayout() {
  return (
    <div className="auth-shell">
      <header className="auth-shell__top">
        <BrandMark />
        <div className="auth-shell__top-actions">
          <Link to="/" className="auth-shell__back">
            <i className="bi bi-arrow-left" aria-hidden="true"></i>
            <span>Volver al inicio</span>
          </Link>
          <ThemeSwitcher variant="labeled" />
        </div>
      </header>

      <main className="auth-shell__main">
        <aside className="auth-brand" aria-label="Presentación de Diagramalo">
          <span className="auth-brand__eyebrow">
            <i className="bi bi-stars" aria-hidden="true"></i>
            Suite de diagramas · Gratis para siempre
          </span>
          <p className="auth-brand__title">
            De una idea a un diagrama impecable, sin dibujar a mano.
          </p>
          <p className="auth-brand__lead">
            Diagramalo convierte procesos, modelos de datos y UML en diagramas
            ordenados con auto-layout y exportación editable.
          </p>
          <ul className="auth-brand__list">
            <li>
              <span className="auth-brand__check" aria-hidden="true">
                <i className="bi bi-check-lg"></i>
              </span>
              <span>32 figuras ISO, ramas, ciclos y auto-layout ELK.js.</span>
            </li>
            <li>
              <span className="auth-brand__check" aria-hidden="true">
                <i className="bi bi-check-lg"></i>
              </span>
              <span>Exportación editable a Word, Dia, JSON, SVG y PNG.</span>
            </li>
            <li>
              <span className="auth-brand__check" aria-hidden="true">
                <i className="bi bi-check-lg"></i>
              </span>
              <span>Apariencia Blanco, Oscuro o Azul marino, siempre legible.</span>
            </li>
          </ul>
          <div className="auth-brand__chips" aria-hidden="true">
            <span className="auth-brand__chip">5 herramientas</span>
            <span className="auth-brand__chip">32 figuras</span>
            <span className="auth-brand__chip">3 temas</span>
          </div>
        </aside>

        <div className="auth-card">
          <Outlet />
        </div>
      </main>

      <footer className="auth-shell__footer">
        <span>© 2026 Diagramalo · Suite gratuita de diagramación</span>
        <span>Tus credenciales viajan solo contra tu propio backend.</span>
      </footer>
    </div>
  )
}
