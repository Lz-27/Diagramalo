import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../../domain/demoTemplate.ts'
import { sortNodesByOrder } from '../../domain/flowStructure.ts'
import { DecisionBranches } from './DecisionBranches.tsx'
import { resolveDecisionBranchState } from './decisionBranchState.ts'

const STEPS = sortNodesByOrder(createDemoTemplate().nodes)

describe('resolveDecisionBranchState', () => {
  it('usa el siguiente paso como destino Sí por defecto y deja No sin salida', () => {
    const state = resolveDecisionBranchState(STEPS, 'node_3', undefined)

    expect(state.nextStep?.id).toBe('node_4')
    expect(state.yesValue).toBe('node_4')
    expect(state.noValue).toBe('')
    expect(state.targets.map(({ node }) => node.id)).toEqual([
      'node_1',
      'node_2',
      'node_4',
      'node_5',
    ])
  })

  it('respeta overrides Sí y No hacia pasos anteriores (bucles)', () => {
    const state = resolveDecisionBranchState(STEPS, 'node_3', {
      yes: 'node_5',
      no: 'node_2',
    })

    expect(state.yesValue).toBe('node_5')
    expect(state.noValue).toBe('node_2')
  })

  it('descarta destinos inexistentes o hacia sí mismo', () => {
    const state = resolveDecisionBranchState(STEPS, 'node_3', {
      yes: 'node_9',
      no: 'node_3',
    })

    expect(state.yesValue).toBe('node_4')
    expect(state.noValue).toBe('')
  })

  it('deja Sí sin destino cuando la decisión es el último paso', () => {
    const tail = [...STEPS, {
      ...STEPS[2],
      id: 'node_6',
      order: 5,
      label: '¿Seguir?',
    }]
    const state = resolveDecisionBranchState(tail, 'node_6', undefined)

    expect(state.nextStep).toBeUndefined()
    expect(state.yesValue).toBe('')
    expect(state.noValue).toBe('')
  })

  it('tolera un nodo que no pertenece a la secuencia', () => {
    const state = resolveDecisionBranchState(STEPS, 'fantasma', { no: 'node_2' })

    expect(state.nextStep).toBeUndefined()
    expect(state.yesValue).toBe('')
    expect(state.noValue).toBe('node_2')
    expect(state.targets).toHaveLength(STEPS.length)
  })
})

describe('DecisionBranches', () => {
  function render(nodeId: string, stepNumber: number, branch?: { yes?: string; no?: string }) {
    return renderToStaticMarkup(
      <DecisionBranches
        nodeId={nodeId}
        stepNumber={stepNumber}
        steps={STEPS}
        branch={branch}
        onSelectBranch={() => undefined}
      />,
    )
  }

  it('muestra los dos selectores etiquetados y excluye el propio paso', () => {
    const html = render('node_3', 3, { no: 'node_2' })

    expect(html).toContain('aria-label="Destino de la rama Sí del paso 3"')
    expect(html).toContain('aria-label="Destino de la rama No del paso 3"')
    expect(html).toContain('Rutas de la decisión')
    expect(html).toContain('Paso 4 · Mostrar resultado (siguiente)')
    expect(html).not.toContain('Paso 3 · ¿Condición cumplida?')
    expect(html).toContain('value="node_2"')
    expect(html).toContain('Los destinos anteriores se dibujan como bucles.')
  })

  it('incluye la opción sin salida y el aviso cuando No está vacío', () => {
    const html = render('node_3', 3)

    expect(html).toContain('Sin salida')
    expect(html).toContain('La rama No aún no tiene salida.')
  })
})
