import type { ReactNode } from 'react'
import type { ShapeType } from '../../domain/shapeRegistry.ts'
import { SWITCH_OPTION_GEOMETRY } from '../../domain/switchGeometry.ts'
import './ShapeSvg.css'

export interface ShapeSvgProps {
  type: ShapeType
  fill?: string
  stroke?: string
  strokeWidth?: number
  className?: string
  title?: string
  /** Cantidad de casillas de opción dibujadas para la figura `switch`. */
  optionCount?: number
}

export const DEFAULT_SWITCH_OPTION_COUNT = 3

function buildSwitchGeometry(optionCount: number): ReactNode {
  const cells = Math.max(1, Math.floor(optionCount))
  const left = SWITCH_OPTION_GEOMETRY.left * 100
  const right = SWITCH_OPTION_GEOMETRY.right * 100
  const top = SWITCH_OPTION_GEOMETRY.top * 100
  const bottom = SWITCH_OPTION_GEOMETRY.bottom * 100
  const cellWidth = (right - left) / cells
  return (
    <>
      <polygon points={`50,2 ${right},${top} ${left},${top}`} />
      {Array.from({ length: cells }, (_, index) => (
        <rect
          key={`switch-cell-${index}`}
          x={left + index * cellWidth}
          y={top}
          width={cellWidth}
          height={bottom - top}
        />
      ))}
    </>
  )
}

/**
 * Trazados SVG vectoriales de las 32 figuras del catálogo.
 *
 * El `viewBox` 0..100 se estira al tamaño del contenedor; los trazos usan
 * `vector-effect: non-scaling-stroke` para conservar un grosor legible.
 */
const SHAPE_GEOMETRY: Record<ShapeType, ReactNode> = {
  process: <rect x="3" y="3" width="94" height="94" />,

  alternate_process: <rect x="3" y="3" width="94" height="94" rx="18" ry="18" />,

  decision: <polygon points="50,3 97,50 50,97 3,50" />,

  data: <polygon points="20,3 97,3 80,97 3,97" />,

  predefined_process: (
    <>
      <rect x="3" y="3" width="94" height="94" />
      <line x1="18" y1="3" x2="18" y2="97" fill="none" />
      <line x1="82" y1="3" x2="82" y2="97" fill="none" />
    </>
  ),

  internal_storage: (
    <>
      <rect x="3" y="3" width="94" height="94" />
      <line x1="17" y1="3" x2="17" y2="97" fill="none" />
      <line x1="3" y1="17" x2="97" y2="17" fill="none" />
    </>
  ),

  document: (
    <path d="M 3 3 H 97 V 80 C 82 96 68 70 50 82 C 32 94 18 76 3 86 Z" />
  ),

  multidocument: (
    <>
      <path d="M 19 9 H 96 V 76 C 82 90 70 68 55 79 C 42 87 30 76 19 83 Z" />
      <path d="M 4 20 H 81 V 90 C 67 100 55 80 42 89 C 30 96 18 84 4 91 Z" />
    </>
  ),

  terminator: <rect x="3" y="3" width="94" height="94" rx="47" ry="47" />,

  preparation: <polygon points="20,3 80,3 97,50 80,97 20,97 3,50" />,

  manual_input: <polygon points="3,24 97,3 97,97 3,97" />,

  manual_operation: <polygon points="3,3 97,3 80,97 20,97" />,

  connector: <circle cx="50" cy="50" r="47" />,

  offpage_connector: <polygon points="3,3 97,3 97,62 50,97 3,62" />,

  card: <polygon points="23,3 97,3 97,97 3,97 3,23" />,

  punched_tape: (
    <path d="M 3 22 C 18 6 33 6 50 20 C 67 34 82 34 97 18 L 97 78 C 82 94 67 94 50 80 C 33 66 18 66 3 82 Z" />
  ),

  summing_junction: (
    <>
      <circle cx="50" cy="50" r="47" />
      <line x1="17" y1="17" x2="83" y2="83" fill="none" />
      <line x1="83" y1="17" x2="17" y2="83" fill="none" />
    </>
  ),

  or: (
    <>
      <circle cx="50" cy="50" r="47" />
      <line x1="3" y1="50" x2="97" y2="50" fill="none" />
      <line x1="50" y1="3" x2="50" y2="97" fill="none" />
    </>
  ),

  collate: <polygon points="3,3 97,3 50,50 97,97 3,97 50,50" />,

  sort: (
    <>
      <polygon points="50,3 97,50 50,97 3,50" />
      <line x1="3" y1="50" x2="97" y2="50" fill="none" />
    </>
  ),

  extract: <polygon points="50,3 97,97 3,97" />,

  merge: <polygon points="3,3 97,3 50,97" />,

  stored_data: (
    <path d="M 4 3 H 82 C 98 3 98 97 82 97 H 4 C 20 97 20 3 4 3 Z" />
  ),

  delay: (
    <path d="M 3 3 H 48 C 82 3 97 20 97 50 C 97 80 82 97 48 97 H 3 Z" />
  ),

  sequential_access: (
    <>
      <path d="M 79.7 49.8 L 95 94 L 52.8 76.7 Z" />
      <circle cx="43" cy="40" r="38" />
    </>
  ),

  magnetic_disk: (
    <>
      <path d="M 12 20 V 80 C 12 94 88 94 88 80 V 20 Z" />
      <ellipse cx="50" cy="20" rx="38" ry="13" />
    </>
  ),

  direct_access: (
    <>
      <path d="M 24 10 H 76 V 90 H 24 C 8 90 8 10 24 10 Z" />
      <ellipse cx="76" cy="50" rx="15" ry="40" />
    </>
  ),

  display: (
    <path d="M 3 50 L 22 3 H 78 C 92 3 97 18 97 50 C 97 82 92 97 78 97 H 22 Z" />
  ),

  // Estructuras repetitivas: hexágono alargado (FOR) y pentágono invertido
  // con punta izquierda y base recta derecha (WHILE / DO WHILE).
  for_loop: <polygon points="12,3 88,3 97,50 88,97 12,97 3,50" />,

  while_loop: <polygon points="3,50 26,3 97,3 97,97 26,97" />,

  do_while_loop: <polygon points="3,50 26,3 97,3 97,97 26,97" />,

  // Condicional múltiple: triángulo superior ancho acoplado a la fila de
  // casillas de opciones (la cantidad se ajusta con `optionCount`).
  switch: buildSwitchGeometry(DEFAULT_SWITCH_OPTION_COUNT),
}

export function ShapeSvg({
  type,
  fill = '#E4EEFB',
  stroke = '#1E4B8F',
  strokeWidth,
  className,
  title,
  optionCount = DEFAULT_SWITCH_OPTION_COUNT,
}: ShapeSvgProps) {
  const classes = className ? `shape-svg ${className}` : 'shape-svg'
  const geometry =
    type === 'switch' ? buildSwitchGeometry(optionCount) : SHAPE_GEOMETRY[type]
  const resolvedStrokeWidth = strokeWidth ?? (type === 'connector' ? 1.35 : 1.8)

  return (
    <svg
      className={classes}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      fill={fill}
      stroke={stroke}
      strokeWidth={resolvedStrokeWidth}
      strokeLinejoin="round"
      strokeLinecap="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {geometry}
    </svg>
  )
}
