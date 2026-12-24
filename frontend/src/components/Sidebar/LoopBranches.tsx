import type { DiagramNode } from '../../domain/ir.ts'
import type { LoopConnection, LoopControlType } from '../../domain/flowStructure.ts'

const MAX_OPTION_LABEL = 28

function stepOptionLabel(node: DiagramNode, index: number): string {
  const raw = node.label.trim()
  const trimmed =
    raw.length > MAX_OPTION_LABEL
      ? `${raw.slice(0, MAX_OPTION_LABEL - 1).trimEnd()}…`
      : raw
  return `Paso ${index + 1} · ${trimmed || 'Sin etiqueta'}`
}

const LOOP_COPY: Readonly<
  Record<LoopControlType, { heading: string; field: string; hint: string }>
> = {
  for_loop: {
    heading: 'Conector del ciclo PARA',
    field: 'Conector de cierre',
    hint: 'El conector del cuerpo retorna por su lado izquierdo al hexágono; su salida inferior continúa el flujo.',
  },
  while_loop: {
    heading: 'Conector del ciclo MIENTRAS',
    field: 'Conector de cierre',
    hint: 'El conector del cuerpo retorna al pentágono; su salida inferior lleva la etiqueta No.',
  },
  do_while_loop: {
    heading: 'Conector del ciclo HACER MIENTRAS',
    field: 'Conector inicial',
    hint: 'La punta izquierda del pentágono retorna al conector inicial con Sí; la salida inferior lleva No.',
  },
}

export interface LoopBranchesProps {
  nodeId: string
  nodeType: LoopControlType
  stepNumber: number
  steps: readonly DiagramNode[]
  loop: LoopConnection | undefined
  onSelectConnector: (connectorNodeId: string | null) => void
}

/**
 * Controles contextuales de una estructura repetitiva: enlaza el control con
 * el conector (círculo) que cierra el cuerpo (FOR / WHILE) o que lo inicia
 * (DO WHILE). Las rutas de retorno y salida se derivan de ese enlace.
 */
export function LoopBranches({
  nodeId,
  nodeType,
  stepNumber,
  steps,
  loop,
  onSelectConnector,
}: LoopBranchesProps) {
  const copy = LOOP_COPY[nodeType]
  const connectors = steps
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => node.id !== nodeId && node.type === 'connector')
  const connectorIds = new Set(connectors.map(({ node }) => node.id))
  const value = loop?.connector && connectorIds.has(loop.connector) ? loop.connector : ''

  return (
    <div
      className="loop-branches"
      role="group"
      aria-label={`Rutas del ciclo del paso ${stepNumber}`}
    >
      <div className="loop-branches__head">
        <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
        <span>{copy.heading}</span>
      </div>

      <label className="loop-branches__field">
        <span className="loop-branches__label">{copy.field}</span>
        <select
          className="form-select form-select-sm loop-branches__select"
          aria-label={`Conector del ciclo del paso ${stepNumber}`}
          value={value}
          onChange={(event) => {
            const target = event.target.value
            onSelectConnector(target === '' ? null : target)
          }}
        >
          <option value="">Sin conector</option>
          {connectors.map(({ node, index }) => (
            <option key={node.id} value={node.id}>
              {stepOptionLabel(node, index)}
            </option>
          ))}
        </select>
      </label>

      <p className="loop-branches__hint">{copy.hint}</p>
    </div>
  )
}
