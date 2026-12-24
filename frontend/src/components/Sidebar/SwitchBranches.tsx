import {
  defaultSwitchOptions,
  type SwitchConnection,
} from '../../domain/flowStructure.ts'
import type { DiagramNode } from '../../domain/ir.ts'

const MAX_OPTION_LABEL = 28

function stepOptionLabel(node: DiagramNode, index: number): string {
  const raw = node.label.trim()
  const trimmed =
    raw.length > MAX_OPTION_LABEL
      ? `${raw.slice(0, MAX_OPTION_LABEL - 1).trimEnd()}…`
      : raw
  return `Paso ${index + 1} · ${trimmed || 'Sin etiqueta'}`
}

export interface SwitchBranchesProps {
  nodeId: string
  stepNumber: number
  steps: readonly DiagramNode[]
  connection: SwitchConnection | undefined
  onSelectConnector: (connectorNodeId: string | null) => void
  onChangeOption: (optionIndex: number, patch: { label?: string; target: string | null }) => void
  onAddOption: () => void
  onRemoveOption: (optionIndex: number) => void
}

/**
 * Controles contextuales de una estructura `SEGÚN (SWITCH)`: edita las
 * casillas de opción, su bloque de destino y el conector único donde todas
 * las ramas convergen.
 */
export function SwitchBranches({
  nodeId,
  stepNumber,
  steps,
  connection,
  onSelectConnector,
  onChangeOption,
  onAddOption,
  onRemoveOption,
}: SwitchBranchesProps) {
  const nodeIndex = steps.findIndex((step) => step.id === nodeId)
  const targets = steps
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => node.id !== nodeId)
  const targetIds = new Set(targets.map(({ node }) => node.id))
  const connectors = steps
    .map((node, index) => ({ node, index }))
    .filter(
      ({ node, index }) =>
        node.id !== nodeId &&
        node.type === 'connector' &&
        (nodeIndex < 0 || index > nodeIndex),
    )
  const connectorIds = new Set(connectors.map(({ node }) => node.id))
  const connectorValue =
    connection?.connector && connectorIds.has(connection.connector)
      ? connection.connector
      : ''
  const options =
    connection?.options && connection.options.length > 0
      ? connection.options
      : defaultSwitchOptions()

  const hint = !connectorValue
    ? 'Elige un conector (círculo) posterior para unir todas las opciones.'
    : 'Cada opción desciende a su bloque y converge en el conector.'

  return (
    <div
      className="switch-branches"
      role="group"
      aria-label={`Opciones de SEGÚN del paso ${stepNumber}`}
    >
      <div className="switch-branches__head">
        <i className="bi bi-diagram-2" aria-hidden="true"></i>
        <span>Opciones de SEGÚN</span>
      </div>

      <label className="switch-branches__connector">
        <span className="switch-branches__connector-label">
          <i className="bi bi-circle" aria-hidden="true"></i>
          Conector de convergencia
        </span>
        <select
          className="form-select form-select-sm switch-branches__select"
          aria-label={`Conector de convergencia del paso ${stepNumber}`}
          value={connectorValue}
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

      <div className="switch-branches__options">
        {options.map((option, index) => {
          const explicitTarget =
            option.target && targetIds.has(option.target) ? option.target : ''
          const selectValue = explicitTarget || connectorValue
          return (
            <div key={`switch-option-${index}`} className="switch-option">
              <span className="switch-option__index" aria-hidden="true">
                {index + 1}
              </span>
              <input
                type="text"
                className="form-control form-control-sm switch-option__label"
                aria-label={`Etiqueta de la opción ${index + 1} del paso ${stepNumber}`}
                placeholder={`Opción ${index + 1}`}
                value={option.label}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => {
                  onChangeOption(index, { label: event.target.value, target: explicitTarget || null })
                }}
              />
              <select
                className="form-select form-select-sm switch-option__target"
                aria-label={`Destino de la opción ${index + 1} del paso ${stepNumber}`}
                value={selectValue}
                onChange={(event) => {
                  const target = event.target.value
                  onChangeOption(index, {
                    label: option.label,
                    target: target === '' || target === connectorValue ? null : target,
                  })
                }}
              >
                <option value="">Sin destino</option>
                {connectors
                  .filter(({ node }) => node.id === connectorValue)
                  .map(({ node, index: position }) => (
                    <option key={node.id} value={node.id}>
                      {stepOptionLabel(node, position)} (conector)
                    </option>
                  ))}
                {targets
                  .filter(({ node }) => node.id !== connectorValue)
                  .map(({ node, index: position }) => (
                    <option key={node.id} value={node.id}>
                      {stepOptionLabel(node, position)}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                className="icon-btn switch-option__remove"
                aria-label={`Eliminar opción ${index + 1} del paso ${stepNumber}`}
                title="Eliminar opción"
                disabled={options.length <= 1}
                onClick={() => onRemoveOption(index)}
              >
                <i className="bi bi-x-lg" aria-hidden="true"></i>
              </button>
            </div>
          )
        })}
      </div>

      <button
        type="button"
        className="switch-branches__add"
        aria-label={`Agregar opción al paso ${stepNumber}`}
        onClick={onAddOption}
      >
        <i className="bi bi-plus-lg" aria-hidden="true"></i>
        Agregar opción
      </button>

      <p className="switch-branches__hint">{hint}</p>
    </div>
  )
}
