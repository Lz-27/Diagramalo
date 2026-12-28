import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../shared/auth/useAuth.ts'
import { TOOL_REGISTRY } from '../tools/toolRegistry.ts'
import {
  TOOL_CATEGORIES,
  TOOL_FILTERS,
  TOOL_STATUS_TONES,
  getToolStatusLabel,
  isToolUsable,
  type ToolCategory,
  type ToolFilterId,
} from '../tools/types.ts'
import {
  exportFormatLabel,
  filterToolCatalog,
  toolEntryHref,
} from './landingUtils.ts'
import '../styles/landing.css'

const CATEGORY_LABELS: Readonly<Record<ToolCategory, string>> = Object.fromEntries(
  TOOL_CATEGORIES.map((category) => [category.id, category.label]),
) as Record<ToolCategory, string>

const COMPARE_ROWS = [
  {
    label: 'Forma de trabajo',
    visio: 'Arrastrar formas y alinear a mano',
    diagramalo: 'Panel estructurado + auto-layout ELK.js',
  },
  {
    label: 'Exportación editable',
    visio: 'Formatos nativos sujetos a licencia',
    diagramalo: 'Word (.docx), Dia (.dia), JSON, SVG y PNG',
  },
  {
    label: 'Reglas del diagrama',
    visio: 'Lienzo libre: el orden depende de ti',
    diagramalo: '32 figuras ISO con flujo, ramas y ciclos guiados',
  },
  {
    label: 'Precio',
    visio: 'Licencia de pago recurrente',
    diagramalo: 'Cuenta gratuita, sin tarjeta ni prueba',
  },
  {
    label: 'Apariencia de la interfaz',
    visio: 'Tema fijo según la versión',
    diagramalo: 'Blanco, Oscuro y Azul marino con contraste AA',
  },
] as const

const FEATURE_HIGHLIGHTS = [
  {
    icon: 'bi-magic',
    title: 'Cero dibujo manual',
    text: 'Describe pasos, decisiones y ramas en el panel; el layout se recalcula solo y se mantiene legible.',
  },
  {
    icon: 'bi-file-earmark-arrow-down',
    title: 'Exportación editable de verdad',
    text: 'Genera Word y Dia nativos, además de JSON, SVG y PNG, sin encerrar tu trabajo en un formato cerrado.',
  },
  {
    icon: 'bi-unlock',
    title: 'Gratis y sin fricción',
    text: 'Regístrate con correo o identificador/DNI en segundos. Los tres temas de interfaz están incluidos.',
  },
] as const

const ROADMAP_ITEMS = [
  {
    phase: 'Fase 1',
    title: 'Diagramas de Flujo + cuentas + temas',
    detail:
      'Editor completo con 32 figuras, auto-layout, exportación editable y acceso protegido. Ya disponible.',
    state: 'available' as const,
  },
  {
    phase: 'Fase 2',
    title: 'Exportación universal en el navegador',
    detail: 'SVG nítido, PNG en alta resolución y copia directa al portapapeles.',
    state: 'next' as const,
  },
  {
    phase: 'Fase 3',
    title: 'Entity-Relationship Chen + SQL DDL',
    detail:
      'Entidades fuertes y débiles, atributos PK/FK y cardinalidades con DDL generado.',
    state: 'next' as const,
  },
  {
    phase: 'Fase 4',
    title: 'UML Clases',
    detail:
      'Clases, interfaces, herencia y composición con ida y vuelta a Mermaid y PlantUML.',
    state: 'next' as const,
  },
  {
    phase: 'Fases 5 y 6',
    title: 'Nube, Mi Perfil completo y panel admin',
    detail:
      'Proyectos sincronizados, plantillas, enlaces compartibles y métricas de uso.',
    state: 'next' as const,
  },
  {
    phase: 'Fase 7',
    title: 'UML Casos de Uso y Secuencia',
    detail: 'Actores, mensajes y fragmentos combinados con auto-layout propio.',
    state: 'next' as const,
  },
] as const

export function LandingPage() {
  const { status, user, isAuthenticated } = useAuth()
  const location = useLocation()
  const [filter, setFilter] = useState<ToolFilterId>('all')
  const [query, setQuery] = useState('')

  const authenticated = status === 'authenticated' && user !== null
  const tools = useMemo(
    () => filterToolCatalog(TOOL_REGISTRY, filter, query),
    [filter, query],
  )
  const hasActiveFilters = filter !== 'all' || query.trim().length > 0

  useEffect(() => {
    if (!location.hash) {
      return
    }
    const targetId = decodeURIComponent(location.hash.slice(1))
    const target = document.getElementById(targetId)
    if (!target) {
      return
    }
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [location.hash])

  const resetFilters = () => {
    setFilter('all')
    setQuery('')
  }

  return (
    <div className="landing">
      <section className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero__inner">
          <div className="landing-hero__copy">
            <span className="landing-hero__badge">
              <i className="bi bi-stars" aria-hidden="true"></i>
              Suite gratuita · Diagramas de Flujo ya disponibles
            </span>
            <h1 className="landing-hero__title" id="landing-hero-title">
              Diagramas profesionales,{' '}
              <span className="landing-hero__highlight">sin dibujar a mano.</span>
            </h1>
            <p className="landing-hero__lead">
              Diagramalo convierte procesos, modelos de datos y UML en diagramas
              ordenados con auto-layout, edición estructurada y exportación editable.
              Empieza hoy con Diagramas de Flujo y crece con toda la suite.
            </p>
            <div className="landing-hero__actions">
              {authenticated ? (
                <>
                  <Link to="/app" className="btn btn-primary landing-btn landing-btn--lg">
                    Ir a mis proyectos
                    <i className="bi bi-arrow-right" aria-hidden="true"></i>
                  </Link>
                  <a href="#herramientas" className="btn landing-btn landing-btn--ghost landing-btn--lg">
                    Explorar herramientas
                  </a>
                </>
              ) : (
                <>
                  <Link
                    to="/registro?next=%2Fapp%2Fflujos"
                    className="btn btn-primary landing-btn landing-btn--lg"
                  >
                    Crear cuenta gratis
                    <i className="bi bi-arrow-right" aria-hidden="true"></i>
                  </Link>
                  <Link
                    to="/login?next=%2Fapp%2Fflujos"
                    className="btn landing-btn landing-btn--ghost landing-btn--lg"
                  >
                    Iniciar sesión
                  </Link>
                </>
              )}
              <a href="#herramientas" className="landing-hero__link">
                Ver las 5 herramientas
                <i className="bi bi-arrow-down-short" aria-hidden="true"></i>
              </a>
            </div>
            <ul className="landing-hero__trust">
              <li>
                <i className="bi bi-check-circle-fill" aria-hidden="true"></i>
                Gratis para siempre
              </li>
              <li>
                <i className="bi bi-check-circle-fill" aria-hidden="true"></i>
                Word, Dia, JSON, SVG y PNG
              </li>
              <li>
                <i className="bi bi-check-circle-fill" aria-hidden="true"></i>
                3 temas accesibles
              </li>
            </ul>
          </div>

          <div
            className="hero-preview"
            role="img"
            aria-label="Vista previa del editor de Diagramalo: panel de pasos con Inicio, Recibir solicitud, ¿Solicitud completa?, Aprobar, Solicitar datos y Fin; y lienzo con el diagrama conectado automáticamente, ramas Sí y No, y auto-layout ELK.js."
          >
            <div className="hero-preview__window">
              <div className="hero-preview__bar" aria-hidden="true">
                <span className="hero-preview__dots">
                  <i></i>
                  <i></i>
                  <i></i>
                </span>
                <span className="hero-preview__brand">
                  <span className="hero-preview__brand-icon">
                    <i className="bi bi-diagram-3"></i>
                  </span>
                  Diagramalo
                </span>
                <span className="hero-preview__filename">
                  flujo-de-aprobacion.diagramalo
                </span>
                <span className="hero-preview__badge">Auto-layout ELK.js</span>
              </div>

              <div className="hero-preview__body">
                <aside className="hero-steps" aria-hidden="true">
                  <div className="hero-steps__head">
                    <span className="hero-steps__title">Pasos del flujo</span>
                    <span className="hero-steps__count">6</span>
                  </div>
                  <ol className="hero-steps__list">
                    <li className="hero-step hero-step--start">
                      <span className="hero-step__num">1</span>
                      <span className="hero-step__label">Inicio</span>
                      <span className="hero-step__shape hero-step__shape--pill"></span>
                    </li>
                    <li className="hero-step">
                      <span className="hero-step__num">2</span>
                      <span className="hero-step__label">Recibir solicitud</span>
                      <span className="hero-step__shape"></span>
                    </li>
                    <li className="hero-step hero-step--decision">
                      <span className="hero-step__num">3</span>
                      <span className="hero-step__label">¿Solicitud completa?</span>
                      <span className="hero-step__shape hero-step__shape--diamond"></span>
                    </li>
                    <li className="hero-step hero-step--ok">
                      <span className="hero-step__num">4</span>
                      <span className="hero-step__label">Aprobar</span>
                      <span className="hero-step__shape"></span>
                    </li>
                    <li className="hero-step hero-step--warn">
                      <span className="hero-step__num">5</span>
                      <span className="hero-step__label">Solicitar datos</span>
                      <span className="hero-step__shape"></span>
                    </li>
                    <li className="hero-step hero-step--end">
                      <span className="hero-step__num">6</span>
                      <span className="hero-step__label">Fin</span>
                      <span className="hero-step__shape hero-step__shape--pill"></span>
                    </li>
                  </ol>
                  <div className="hero-steps__hint">
                    <i className="bi bi-shuffle" aria-hidden="true"></i>
                    Auto-layout activo
                  </div>
                </aside>

                <div className="hero-flow" aria-hidden="true">
                  <svg
                    className="hero-flow__svg"
                    viewBox="0 0 360 436"
                    fill="none"
                  >
                    <defs>
                      <marker
                        id="hero-flow-arrow"
                        viewBox="0 0 10 10"
                        refX="8.5"
                        refY="5"
                        markerWidth="6.5"
                        markerHeight="6.5"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1 L 9 5 L 0 9 z" className="hf-arrowhead" />
                      </marker>
                    </defs>

                    <g className="hf-edges">
                      <path
                        d="M180 52 V72"
                        markerEnd="url(#hero-flow-arrow)"
                      />
                      <path
                        d="M180 112 V134"
                        markerEnd="url(#hero-flow-arrow)"
                      />
                      <path
                        d="M180 222 V236 H96 V256"
                        markerEnd="url(#hero-flow-arrow)"
                      />
                      <path
                        d="M180 236 H264 V256"
                        markerEnd="url(#hero-flow-arrow)"
                      />
                      <path d="M96 300 V338 H171" />
                      <path d="M264 300 V338 H189" />
                      <path
                        d="M180 347 V378"
                        markerEnd="url(#hero-flow-arrow)"
                      />
                    </g>

                    <g className="hf-edge-labels">
                      <rect
                        x="124"
                        y="220"
                        width="26"
                        height="18"
                        rx="9"
                        className="hf-edge-label-bg"
                      />
                      <text x="137" y="233" textAnchor="middle" className="hf-edge-label">
                        Sí
                      </text>
                      <rect
                        x="210"
                        y="220"
                        width="26"
                        height="18"
                        rx="9"
                        className="hf-edge-label-bg"
                      />
                      <text x="223" y="233" textAnchor="middle" className="hf-edge-label">
                        No
                      </text>
                    </g>

                    <g>
                      <rect
                        x="136"
                        y="14"
                        width="88"
                        height="38"
                        rx="19"
                        className="hf-node hf-node--start"
                      />
                      <text
                        x="180"
                        y="38"
                        textAnchor="middle"
                        className="hf-label hf-label--start"
                      >
                        Inicio
                      </text>
                    </g>

                    <g>
                      <rect
                        x="100"
                        y="72"
                        width="160"
                        height="40"
                        rx="11"
                        className="hf-node"
                      />
                      <text x="180" y="97" textAnchor="middle" className="hf-label">
                        Recibir solicitud
                      </text>
                    </g>

                    <g>
                      <path
                        d="M180 134 L262 178 L180 222 L98 178 Z"
                        className="hf-node hf-node--decision"
                      />
                      <text
                        x="180"
                        y="175"
                        textAnchor="middle"
                        className="hf-label hf-label--decision"
                      >
                        ¿Solicitud
                      </text>
                      <text
                        x="180"
                        y="189"
                        textAnchor="middle"
                        className="hf-label hf-label--decision"
                      >
                        completa?
                      </text>
                    </g>

                    <g>
                      <rect
                        x="34"
                        y="256"
                        width="124"
                        height="44"
                        rx="12"
                        className="hf-node hf-node--ok"
                      />
                      <text
                        x="96"
                        y="282"
                        textAnchor="middle"
                        className="hf-label hf-label--ok"
                      >
                        Aprobar
                      </text>
                    </g>

                    <g>
                      <rect
                        x="202"
                        y="256"
                        width="124"
                        height="44"
                        rx="12"
                        className="hf-node hf-node--warn"
                      />
                      <text
                        x="264"
                        y="282"
                        textAnchor="middle"
                        className="hf-label hf-label--warn"
                      >
                        Solicitar datos
                      </text>
                    </g>

                    <g>
                      <circle
                        cx="180"
                        cy="338"
                        r="9"
                        className="hf-connector"
                      />
                    </g>

                    <g>
                      <rect
                        x="136"
                        y="378"
                        width="88"
                        height="38"
                        rx="19"
                        className="hf-node hf-node--end"
                      />
                      <text
                        x="180"
                        y="402"
                        textAnchor="middle"
                        className="hf-label hf-label--end"
                      >
                        Fin
                      </text>
                    </g>
                  </svg>
                </div>
              </div>

              <div className="hero-preview__footer" aria-hidden="true">
                <span className="hero-preview__state">
                  <span className="hero-preview__state-dot"></span>
                  Listo
                </span>
                <span className="hero-preview__zoom">100%</span>
              </div>
            </div>

            <span className="hero-preview__chip hero-preview__chip--a" aria-hidden="true">
              <i className="bi bi-grid-3x3-gap"></i>
              32 figuras ISO
            </span>
            <span className="hero-preview__chip hero-preview__chip--b" aria-hidden="true">
              <i className="bi bi-palette"></i>
              3 temas de interfaz
            </span>
          </div>
        </div>
      </section>

      <section
        id="herramientas"
        className="landing-section landing-catalog"
        aria-labelledby="catalog-title"
      >
        <div className="landing-section__head">
          <span className="landing-eyebrow">Catálogo de herramientas</span>
          <h2 className="landing-section__title" id="catalog-title">
            Una suite que crece contigo
          </h2>
          <p className="landing-section__lead">
            Cada herramienta comparte la misma cuenta, el mismo estilo y la misma
            promesa: estructurar el diagrama sin dibujar a mano. Filtra o busca lo que
            necesitas.
          </p>
        </div>

        <div className="catalog-controls">
          <div className="catalog-search">
            <label className="catalog-search__label" htmlFor="tool-search">
              Buscar herramientas
            </label>
            <div className="catalog-search__field">
              <i className="bi bi-search" aria-hidden="true"></i>
              <input
                id="tool-search"
                type="search"
                className="form-control catalog-search__input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Busca por nombre, formato o necesidad (ej. SQL, UML, Word)…"
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  className="catalog-search__clear"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  title="Limpiar búsqueda"
                >
                  <i className="bi bi-x-lg" aria-hidden="true"></i>
                </button>
              )}
            </div>
          </div>

          <div
            className="catalog-filters"
            role="group"
            aria-label="Filtrar herramientas"
          >
            {TOOL_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`catalog-filter${filter === item.id ? ' is-active' : ''}`}
                aria-pressed={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <p className="catalog-count" role="status" aria-live="polite">
          Mostrando <strong>{tools.length}</strong> de {TOOL_REGISTRY.length}{' '}
          herramientas
        </p>

        {tools.length === 0 ? (
          <div className="catalog-empty">
            <span className="catalog-empty__icon" aria-hidden="true">
              <i className="bi bi-search"></i>
            </span>
            <h3 className="catalog-empty__title">Sin resultados para tu búsqueda</h3>
            <p className="catalog-empty__text">
              Prueba con otro término o vuelve a mostrar todo el catálogo.
            </p>
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Limpiar filtros
            </button>
          </div>
        ) : (
          <ul className="tool-grid">
            {tools.map((tool) => {
              const usable = isToolUsable(tool)
              const categoryLabel = CATEGORY_LABELS[tool.category] ?? tool.category
              return (
                <li key={tool.kind} className="tool-grid__item">
                  <article
                    className={`tool-card${usable ? ' tool-card--available' : ' tool-card--soon'}`}
                  >
                    <div className="tool-card__top">
                      <span className="tool-card__icon" aria-hidden="true">
                        <i className={`bi ${tool.icon}`}></i>
                      </span>
                      <span
                        className={`tool-card__status tool-card__status--${TOOL_STATUS_TONES[tool.status] ?? 'soon'}`}
                      >
                        <i className="bi bi-circle-fill" aria-hidden="true"></i>
                        {getToolStatusLabel(tool.status)}
                      </span>
                    </div>
                    <p className="tool-card__category">{categoryLabel}</p>
                    <h3 className="tool-card__title">{tool.name}</h3>
                    <p className="tool-card__tagline">{tool.tagline}</p>
                    <p className="tool-card__description">{tool.description}</p>
                    <div className="tool-card__exports">
                      <span className="tool-card__exports-label">Exporta a</span>
                      <ul className="tool-card__export-list" aria-label="Formatos de exportación">
                        {tool.supportedExports.map((format) => (
                          <li key={format} className="tool-card__export">
                            {exportFormatLabel(format)}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="tool-card__footer">
                      {usable ? (
                        <>
                          <Link
                            to={toolEntryHref(tool, authenticated)}
                            className="btn btn-primary tool-card__cta"
                          >
                            Usar herramienta
                            <i className="bi bi-arrow-right" aria-hidden="true"></i>
                          </Link>
                          <span className="tool-card__note">
                            {authenticated
                              ? 'Se abrirá directamente en tu editor'
                              : 'Te pediremos iniciar sesión para continuar'}
                          </span>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn tool-card__cta tool-card__cta--soon"
                            disabled
                            title="Esta herramienta llegará en una próxima entrega"
                          >
                            <i className="bi bi-hourglass-split" aria-hidden="true"></i>
                            Próximamente
                          </button>
                          <span className="tool-card__note">
                            En diseño activo · Hoja de ruta pública
                          </span>
                        </>
                      )}
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
        {hasActiveFilters && tools.length > 0 && (
          <div className="catalog-reset">
            <button type="button" className="btn catalog-reset__btn" onClick={resetFilters}>
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>
              Restablecer filtros
            </button>
          </div>
        )}
      </section>

      <section
        id="diferenciadores"
        className="landing-section landing-compare"
        aria-labelledby="compare-title"
      >
        <div className="landing-section__head">
          <span className="landing-eyebrow">Diferencia real frente a Visio</span>
          <h2 className="landing-section__title" id="compare-title">
            Menos arrastrar formas. Más pensar el problema.
          </h2>
          <p className="landing-section__lead">
            Visio es un gran lienzo libre, pero exige dibujarlo todo a mano. Diagramalo
            parte de estructuras guiadas, auto-layout y exportación editable para que
            el diagrama salga ordenado desde el primer paso.
          </p>
        </div>

        <div className="compare-layout">
          <div className="compare-table-wrap">
            <table className="compare-table">
              <caption className="visually-hidden">
                Comparación de capacidades entre Microsoft Visio y Diagramalo
              </caption>
              <thead>
                <tr>
                  <th scope="col">Capacidad</th>
                  <th scope="col">Visio</th>
                  <th scope="col">Diagramalo</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td className="compare-table__other">
                      <i className="bi bi-dash-circle" aria-hidden="true"></i>
                      <span>{row.visio}</span>
                    </td>
                    <td className="compare-table__ours">
                      <i className="bi bi-check-circle-fill" aria-hidden="true"></i>
                      <span>{row.diagramalo}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="compare-features">
            {FEATURE_HIGHLIGHTS.map((feature) => (
              <li key={feature.title} className="compare-feature">
                <span className="compare-feature__icon" aria-hidden="true">
                  <i className={`bi ${feature.icon}`}></i>
                </span>
                <div>
                  <h3 className="compare-feature__title">{feature.title}</h3>
                  <p className="compare-feature__text">{feature.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section
        id="hoja-de-ruta"
        className="landing-section landing-roadmap"
        aria-labelledby="roadmap-title"
      >
        <div className="landing-section__head">
          <span className="landing-eyebrow">Hoja de ruta pública</span>
          <h2 className="landing-section__title" id="roadmap-title">
            Lo que ya funciona y lo que viene después
          </h2>
          <p className="landing-section__lead">
            Publicamos el plan por fases para que sepas qué esperar. Cada entrega
            mantiene el editor estable y todas las pruebas en verde.
          </p>
        </div>
        <ol className="roadmap-list">
          {ROADMAP_ITEMS.map((item) => (
            <li
              key={item.phase}
              className={`roadmap-item${item.state === 'available' ? ' roadmap-item--available' : ''}`}
            >
              <div className="roadmap-item__top">
                <span className="roadmap-item__phase">{item.phase}</span>
                <span
                  className={`roadmap-item__status roadmap-item__status--${item.state}`}
                >
                  {item.state === 'available' ? 'Disponible' : 'Próximamente'}
                </span>
              </div>
              <h3 className="roadmap-item__title">{item.title}</h3>
              <p className="roadmap-item__detail">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        id="futuro"
        className="landing-section landing-future"
        data-slot="landing-future"
        aria-labelledby="landing-future-title"
      >
        <div className="landing-future__card">
          <span className="landing-eyebrow">Contenedor extensible para nuevas secciones</span>
          <h2 className="landing-section__title" id="landing-future-title">
            Galería de plantillas y comunidad
          </h2>
          <p className="landing-section__lead">
            Próximamente alojaremos aquí plantillas reutilizables, enlaces compartibles
            y casos de estudio. El contenedor ya está preparado para crecer sin
            rediseñar la portada.
          </p>
          <div className="landing-future__slots" aria-label="Secciones futuras previstas">
            <span className="landing-future__slot">
              <i className="bi bi-collection" aria-hidden="true"></i> Plantillas
            </span>
            <span className="landing-future__slot">
              <i className="bi bi-people" aria-hidden="true"></i> Galería pública
            </span>
            <span className="landing-future__slot">
              <i className="bi bi-journal-richtext" aria-hidden="true"></i> Casos de uso
            </span>
          </div>
        </div>
      </section>

      <section className="landing-cta" aria-labelledby="landing-cta-title">
        <div className="landing-cta__box">
          <div>
            <h2 className="landing-cta__title" id="landing-cta-title">
              {isAuthenticated && user
                ? `Hola, ${user.fullName.split(/\s+/)[0]}. ¿Seguimos diagramando?`
                : 'Tu primer diagrama te está esperando.'}
            </h2>
            <p className="landing-cta__text">
              {isAuthenticated
                ? 'Tus proyectos, tus plantillas y tus tres temas de interfaz están a un clic.'
                : 'Crea tu cuenta gratuita y empieza con Diagramas de Flujo en menos de un minuto.'}
            </p>
          </div>
          <div className="landing-cta__actions">
            {isAuthenticated ? (
              <>
                <Link to="/app" className="btn landing-cta__primary">
                  Abrir mis proyectos
                  <i className="bi bi-arrow-right" aria-hidden="true"></i>
                </Link>
                <Link to="/app/perfil" className="btn landing-cta__secondary">
                  Mi perfil
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/registro?next=%2Fapp%2Fflujos"
                  className="btn landing-cta__primary"
                >
                  Crear cuenta gratis
                  <i className="bi bi-arrow-right" aria-hidden="true"></i>
                </Link>
                <Link to="/login?next=%2Fapp%2Fflujos" className="btn landing-cta__secondary">
                  Iniciar sesión
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
