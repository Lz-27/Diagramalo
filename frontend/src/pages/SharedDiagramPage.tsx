import { Link, useParams } from 'react-router-dom'

/** Enlace público `/s/:slug`: los enlaces compartidos llegan en la Fase 5. */
export function SharedDiagramPage() {
  const { slug } = useParams<{ slug: string }>()
  return (
    <div className="landing">
      <section className="landing-section" aria-labelledby="shared-title">
        <div className="notice-page">
          <span className="notice-page__icon" aria-hidden="true">
            <i className="bi bi-link-45deg"></i>
          </span>
          <span className="landing-eyebrow">Enlace compartido</span>
          <h1 className="notice-page__title" id="shared-title">
            Los enlaces compartidos llegarán pronto
          </h1>
          <p className="notice-page__text">
            El enlace <code>/s/{slug ?? '…'}</code> estará disponible cuando se
            activen los enlaces públicos de solo lectura. Por ahora puedes abrir tus
            proyectos iniciando sesión.
          </p>
          <div className="notice-page__actions">
            <Link to="/login" className="btn btn-primary app-primary-btn">
              Iniciar sesión
            </Link>
            <Link to="/" className="btn app-secondary-btn">
              Volver a la portada
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
