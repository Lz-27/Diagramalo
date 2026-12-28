import { Link } from 'react-router-dom'

/** Vista pública de plantillas: contenedor preparado para la Fase 5. */
export function PlantillasPage() {
  return (
    <div className="landing">
      <section className="landing-section" aria-labelledby="plantillas-title">
        <div className="notice-page">
          <span className="notice-page__icon" aria-hidden="true">
            <i className="bi bi-collection"></i>
          </span>
          <span className="landing-eyebrow">Biblioteca de plantillas</span>
          <h1 className="notice-page__title" id="plantillas-title">
            Plantillas reutilizables, en camino
          </h1>
          <p className="notice-page__text">
            Estamos preparando plantillas revisadas de procesos, bases de datos y UML
            para que empieces en segundos. Mientras tanto, puedes usar la plantilla
            de demostración desde el editor.
          </p>
          <div className="notice-page__actions">
            <Link to="/registro?next=%2Fapp%2Fflujos" className="btn btn-primary app-primary-btn">
              Probar el editor gratis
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
