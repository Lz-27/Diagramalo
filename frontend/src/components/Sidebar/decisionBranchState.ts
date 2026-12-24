import type { DecisionBranches } from '../../domain/flowStructure.ts'
import type { DiagramNode } from '../../domain/ir.ts'

export interface DecisionTargetOption {
  readonly node: DiagramNode
  readonly index: number
}

export interface DecisionBranchState {
  readonly nextStep: DiagramNode | undefined
  readonly targets: readonly DecisionTargetOption[]
  readonly connectors: readonly DecisionTargetOption[]
  readonly connectorValue: string
  readonly yesValue: string
  readonly noValue: string
}

/**
 * Resuelve los destinos efectivos de las ramas `Sí` y `No` de una decisión y
 * su conector de convergencia.
 *
 * La rama `Sí` avanza por defecto al siguiente paso de la secuencia; la rama
 * `No` converge por defecto en el conector elegido. Un override explícito solo
 * se conserva si apunta a otro paso existente.
 */
export function resolveDecisionBranchState(
  steps: readonly DiagramNode[],
  nodeId: string,
  branch: DecisionBranches | undefined,
): DecisionBranchState {
  const index = steps.findIndex((step) => step.id === nodeId)
  const nextStep = index >= 0 ? steps[index + 1] : undefined
  const targets = steps
    .map((node, position) => ({ node, index: position }))
    .filter(({ node }) => node.id !== nodeId)
  const connectors = steps
    .map((node, position) => ({ node, index: position }))
    .filter(
      ({ node, index: position }) =>
        node.id !== nodeId &&
        node.type === 'connector' &&
        (index < 0 || position > index),
    )
  const targetExists = (id: string | undefined): id is string =>
    typeof id === 'string' && targets.some(({ node }) => node.id === id)
  const connectorExists = (id: string | undefined): id is string =>
    typeof id === 'string' && connectors.some(({ node }) => node.id === id)

  const connectorValue = connectorExists(branch?.connector) ? branch.connector : ''
  const yesOverride = targetExists(branch?.yes) ? branch.yes : undefined
  const yesValue = yesOverride ?? nextStep?.id ?? ''
  const noOverride = targetExists(branch?.no) ? branch.no : undefined
  const noValue = noOverride ?? connectorValue

  return { nextStep, targets, connectors, connectorValue, yesValue, noValue }
}
