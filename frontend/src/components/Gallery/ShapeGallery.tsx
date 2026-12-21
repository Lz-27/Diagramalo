import { useState } from 'react'
import {
  SHAPE_CATEGORIES,
  SHAPE_LIST,
  getShapesByCategory,
  type ShapeDefinition,
  type ShapeType,
} from '../../domain/shapeRegistry.ts'
import {
  DEFAULT_THEME_ID,
  THEMES,
  THEME_IDS,
  getNodeStyle,
  type ThemeId,
} from '../../domain/themes.ts'
import { ShapeSvg } from '../Shapes/ShapeSvg.tsx'

const SAMPLE_LABELS: Readonly<Record<ShapeType, string>> = {
  process: 'Proceso',
  alternate_process: 'Alternativo',
  decision: '¿Cumple?',
  data: 'Datos E/S',
  predefined_process: 'Predefinido',
  internal_storage: 'Almacén',
  document: 'Documento',
  multidocument: 'Documentos',
  terminator: 'Inicio / Fin',
  preparation: 'Preparación',
  manual_input: 'Entrada',
  manual_operation: 'Manual',
  connector: 'A',
  offpage_connector: 'Página 2',
  card: 'Tarjeta',
  punched_tape: 'Cinta',
  summing_junction: 'Σ',
  or: 'O',
  collate: 'Intercalar',
  sort: 'Ordenar',
  extract: 'Extraer',
  merge: 'Combinar',
  stored_data: 'Almacenado',
  delay: 'Retraso',
  sequential_access: 'Secuencial',
  magnetic_disk: 'Base de datos',
  direct_access: 'Acceso directo',
  display: 'Pantalla',
}

const MAX_PREVIEW_WIDTH = 210
const MAX_PREVIEW_HEIGHT = 116

function getPreviewSize(shape: ShapeDefinition): { width: number; height: number } {
  const scale = Math.min(
    MAX_PREVIEW_WIDTH / shape.defaultWidth,
    MAX_PREVIEW_HEIGHT / shape.defaultHeight,
  )
  return {
    width: Math.round(shape.defaultWidth * scale),
    height: Math.round(shape.defaultHeight * scale),
  }
}

function getCategorySlug(category: string): string {
  return category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

export function ShapeGallery() {
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_THEME_ID)
  const activeTheme = THEMES[themeId]

  return (
    <div className="gallery-shell">
      <header className="gallery-masthead">
        <div className="gallery-masthead__intro">
          <span className="gallery-mark" aria-hidden="true">
            <i className="bi bi-diagram-3"></i>
          </span>
          <div>
            <p className="gallery-kicker">Fase 1 · Núcleo de dominio</p>
            <h1>Catálogo de figuras</h1>
            <p className="gallery-lead">
              Las 28 figuras estándar ISO / OOXML que alimentan el constructor estructurado
              de diagramas. Trazados SVG escalables y etiquetas centradas.
            </p>
          </div>
        </div>

        <div className="gallery-controls">
          <div className="gallery-stats" aria-label="Resumen del catálogo">
            <div>
              <strong>{SHAPE_LIST.length}</strong>
              <span>figuras</span>
            </div>
            <div>
              <strong>{SHAPE_CATEGORIES.length}</strong>
              <span>categorías</span>
            </div>
            <div>
              <strong>{SHAPE_LIST.length}</strong>
              <span>presets OOXML</span>
            </div>
          </div>
          <label className="theme-field">
            <span>Tema de vista previa</span>
            <select
              className="form-select"
              value={themeId}
              onChange={(event) => setThemeId(event.target.value as ThemeId)}
            >
              {THEME_IDS.map((id) => (
                <option key={id} value={id}>
                  {THEMES[id].name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <nav className="category-nav" aria-label="Categorías de figuras">
        {SHAPE_CATEGORIES.map((category) => {
          const count = getShapesByCategory(category).length
          return (
            <a key={category} href={`#${getCategorySlug(category)}`}>
              {category}
              <span>{count}</span>
            </a>
          )
        })}
      </nav>

      <main className="gallery-main">
        {SHAPE_CATEGORIES.map((category) => {
          const shapes = getShapesByCategory(category)
          return (
            <section
              key={category}
              id={getCategorySlug(category)}
              className="shape-section"
              aria-labelledby={`title-${getCategorySlug(category)}`}
            >
              <div className="section-heading">
                <h2 id={`title-${getCategorySlug(category)}`}>{category}</h2>
                <span>
                  {shapes.length} {shapes.length === 1 ? 'figura' : 'figuras'}
                </span>
              </div>

              <div className="shape-grid">
                {shapes.map((shape) => {
                  const style = getNodeStyle(themeId, shape.type)
                  const size = getPreviewSize(shape)
                  const fontSize = Math.min(14, Math.max(11, Math.round(size.height * 0.18)))

                  return (
                    <article key={shape.type} className="shape-card">
                      <div className="shape-stage">
                        <div
                          className="shape-frame"
                          style={{ width: size.width, height: size.height }}
                        >
                          <ShapeSvg
                            type={shape.type}
                            fill={style.fill}
                            stroke={style.stroke}
                            title={shape.nameEs}
                          />
                          <span
                            className="shape-label"
                            style={{
                              color: style.textColor,
                              backgroundColor: style.fill,
                              fontSize,
                            }}
                          >
                            {SAMPLE_LABELS[shape.type]}
                          </span>
                        </div>
                      </div>
                      <div className="shape-info">
                        <div className="shape-info__title">
                          <h3>{shape.nameEs}</h3>
                          <code>{shape.type}</code>
                        </div>
                        <p>{shape.description}</p>
                        <div className="shape-specs">
                          <span>
                            {shape.defaultWidth} × {shape.defaultHeight} px
                          </span>
                          <span>{shape.ooxmlPreset}</span>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </main>

      <footer className="gallery-footer">
        <span>Tema activo: {activeTheme.name}</span>
        <span>
          Los 28 identificadores coinciden 1:1 entre <code>shapeRegistry.ts</code> y{' '}
          <code>shape_registry.py</code>.
        </span>
      </footer>
    </div>
  )
}
