import { useEffect, useRef } from 'react'
import {
  SHAPE_CATEGORIES,
  getShapeDefinition,
  getShapesByCategory,
  type ShapeType,
} from '../../domain/shapeRegistry.ts'
import { getNodeStyle, type ThemeId } from '../../domain/themes.ts'
import { ShapeSvg } from '../Shapes/ShapeSvg.tsx'

export interface ShapePickerProps {
  currentType: ShapeType
  themeId: ThemeId
  onSelect: (type: ShapeType) => void
  onClose: () => void
}

/**
 * Selector visual compacto de las 32 figuras, agrupadas por las 8 categorías
 * del catálogo. Cada figura se aplica con un solo clic.
 */
export function ShapePicker({
  currentType,
  themeId,
  onSelect,
  onClose,
}: ShapePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const currentShape = getShapeDefinition(currentType)

  useEffect(() => {
    const container = containerRef.current
    if (!container) {
      return
    }
    const target =
      container.querySelector<HTMLButtonElement>('.shape-picker__option.is-current') ??
      container.querySelector<HTMLButtonElement>('.shape-picker__option')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <div
      ref={containerRef}
      className="shape-picker"
      role="dialog"
      aria-label={`Elegir figura para el paso (actual: ${currentShape.nameEs})`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <header className="shape-picker__head">
        <div className="shape-picker__summary">
          <p className="shape-picker__eyebrow">Figura del paso</p>
          <p className="shape-picker__current">
            <strong>{currentShape.nameEs}</strong>
            <span>{currentShape.description}</span>
          </p>
        </div>
        <button
          type="button"
          className="shape-picker__close"
          aria-label="Cerrar selector de figuras"
          onClick={onClose}
        >
          <i className="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </header>

      <div className="shape-picker__scroll">
        {SHAPE_CATEGORIES.map((category) => {
          const shapes = getShapesByCategory(category)
          return (
            <section
              key={category}
              className="shape-picker__category"
              aria-label={category}
            >
              <h4 className="shape-picker__category-title">
                <span>{category}</span>
                <span className="shape-picker__category-count">{shapes.length}</span>
              </h4>
              <div className="shape-picker__grid">
                {shapes.map((shape) => {
                  const style = getNodeStyle(themeId, shape.type)
                  const isCurrent = shape.type === currentType
                  return (
                    <button
                      key={shape.type}
                      type="button"
                      className={`shape-picker__option${isCurrent ? ' is-current' : ''}`}
                      title={`${shape.nameEs}: ${shape.description}`}
                      aria-label={`${shape.nameEs} (${shape.category})`}
                      aria-pressed={isCurrent}
                      onClick={() => onSelect(shape.type)}
                    >
                      <span className="shape-picker__preview" aria-hidden="true">
                        <ShapeSvg
                          type={shape.type}
                          fill={style.fill}
                          stroke={style.stroke}
                        />
                      </span>
                      <span className="shape-picker__name">{shape.nameEs}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      <footer className="shape-picker__foot">
        <span>
          {currentShape.defaultWidth} × {currentShape.defaultHeight} px
        </span>
        <span>Un clic aplica la figura</span>
      </footer>
    </div>
  )
}
