import type { DiagramNode } from '../../domain/ir.ts'
import type {
  BranchLabel,
  DecisionBranches as DecisionBranchesEntry,
} from '../../domain/flowStructure.ts'
import { resolveDecisionBranchState } from './decisionBranchState.ts'

const MAX_OPTION_LABEL = 28

function stepOptionLabel(node: DiagramNode, index: number): string {
  const raw = node.label.trim()
  const trimmed =
    raw.length > MAX_OPTION_LABEL
      ? `${raw.slice(0, MAX_OPTION_LABEL - 1).trimEnd()}…`
      : raw
  return `Paso ${index + 1} · ${trimmed || 'Sin etiqueta'}`
}

export interface DecisionBranchesProps {
  nodeId: string
  stepNumber: number
  steps: readonly DiagramNode[]
  branch: DecisionBranchesEntry | undefined
  onSelectBranch: (branch: BranchLabel, targetNodeId: string | null) => void
}

/**
 * Controles contextuales de una decisión: destino de la rama `Sí` y de la
 * rama `No`, ya sea el siguiente paso, otro paso específico o un bucle hacia
 * un paso anterior.
 */
export function DecisionBranches({
  nodeId,
  stepNumber,
  steps,
  branch,
  onSelectBranch,
}: DecisionBranchesProps) {
  const { nextStep, targets, yesValue, noValue } = resolveDecisionBranchState(
    steps,
    nodeId,
    branch,
  )

  const hint = !nextStep && !yesValue
    ? 'Elige un destino para la rama Sí.'
    : !noValue
      ? 'La rama No aún no tiene salida.'
      : 'Los destinos anteriores se dibujan como bucles.'

  return (
    <div
      className="decision-branches"
      role="group"
      aria-label={`Rutas de la decisión del paso ${stepNumber}`}
    >
      <div className="decision-branches__head">
        <i className="bi bi-signpost-split" aria-hidden="true"></i>
        <span>Rutas de la decisión</span>
      </div>

      <div className="decision-branches__grid">
        <label className="branch-field branch-field--yes">
          <span className="branch-field__label">
            <span className="branch-tag branch-tag--yes">Sí</span>
            destino
          </span>
          <select
            className="form-select form-select-sm branch-field__select"
            aria-label={`Destino de la rama Sí del paso ${stepNumber}`}
            value={yesValue}
            onChange={(event) => {
              const target = event.target.value
              onSelectBranch('Sí', target === '' ? null : target)
            }}
          >
            {nextStep ? null : <option value="">Sin paso siguiente</option>}
            {targets.map(({ node, index }) => (
              <option key={node.id} value={node.id}>
                {stepOptionLabel(node, index)}
                {nextStep && node.id === nextStep.id ? ' (siguiente)' : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="branch-field branch-field--no">
          <span className="branch-field__label">
            <span className="branch-tag branch-tag--no">No</span>
            destino
          </span>
          <select
            className="form-select form-select-sm branch-field__select"
            aria-label={`Destino de la rama No del paso ${stepNumber}`}
            value={noValue}
            onChange={(event) => {
              const target = event.target.value
              onSelectBranch('No', target === '' ? null : target)
            }}
          >
            <option value="">Sin salida</option>
            {targets.map(({ node, index }) => (
              <option key={node.id} value={node.id}>
                {stepOptionLabel(node, index)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="decision-branches__hint">{hint}</p>
    </div>
  )
}
