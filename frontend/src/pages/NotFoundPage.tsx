import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <main className="app-shell">
      <section className="notice-page" aria-labelledby="not-found-title">
        <span className="notice-page__icon" aria-hidden="true">
          <i className="bi bi-compass"></i>
        </span>
        <span className="app-eyebrow">Error 404</span>
        <h1 className="notice-page__title" id="not-found-title">
          Esta página no existe
        </h1>
        <p className="notice-page__text">
          La dirección que abriste no corresponde a ninguna sección de Diagramalo.
          Puede que el enlace haya cambiado o que el diagrama compartido ya no esté
          disponible.
        </p>
        <div className="notice-page__actions">
          <Link to="/" className="btn btn-primary app-primary-btn">
            Volver a la portada
          </Link>
          <Link to="/login" className="btn app-secondary-btn">
            Iniciar sesión
          </Link>
        </div>
      </section>
    </main>
  )
}
