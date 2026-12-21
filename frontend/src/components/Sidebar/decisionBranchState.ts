import type { DecisionBranches } from '../../domain/flowStructure.ts'
import type { DiagramNode } from '../../domain/ir.ts'

export interface DecisionTargetOption {
  readonly node: DiagramNode
  readonly index: number
}

export interface DecisionBranchState {
  readonly nextStep: DiagramNode | undefined
  readonly targets: readonly DecisionTargetOption[]
  readonly yesValue: string
  readonly noValue: string
}

/**
 * Resuelve los destinos efectivos de las ramas `Sí` y `No` de una decisión.
 *
 * La rama `Sí` avanza por defecto al siguiente paso de la secuencia; un
 * override explícito solo se conserva si apunta a otro paso existente. La
 * rama `No` no tiene salida mientras no se elija un destino válido.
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
  const targetExists = (id: string | undefined): id is string =>
    typeof id === 'string' && targets.some(({ node }) => node.id === id)

  const yesOverride = targetExists(branch?.yes) ? branch.yes : undefined
  const yesValue = yesOverride ?? nextStep?.id ?? ''
  const noValue = targetExists(branch?.no) ? branch.no : ''

  return { nextStep, targets, yesValue, noValue }
}
