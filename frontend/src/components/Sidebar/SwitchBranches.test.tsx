import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { sortNodesByOrder, type SwitchConnection } from '../../domain/flowStructure.ts'
import type { DiagramNode } from '../../domain/ir.ts'
import { SwitchBranches } from './SwitchBranches.tsx'

function makeNode(
  id: string,
  order: number,
  type: DiagramNode['type'],
  label: string,
): DiagramNode {
  return { id, order, type, label, x: 0, y: order * 140, width: 200, height: 80 }
}

const STEPS = sortNodesByOrder([
  makeNode('node_1', 0, 'terminator', 'Inicio'),
  makeNode('node_2', 1, 'switch', 'Opción =='),
  makeNode('node_3', 2, 'process', 'Modo = 1'),
  makeNode('node_4', 3, 'process', 'Modo = 2'),
  makeNode('node_5', 4, 'process', 'Modo = 3'),
  makeNode('node_6', 5, 'connector', 'C'),
  makeNode('node_7', 6, 'terminator', 'Fin'),
])

function render(nodeId: string, stepNumber: number, connection?: SwitchConnection) {
  return renderToStaticMarkup(
    <SwitchBranches
      nodeId={nodeId}
      stepNumber={stepNumber}
      steps={STEPS}
      connection={connection}
      onSelectConnector={() => undefined}
      onChangeOption={() => undefined}
      onAddOption={() => undefined}
      onRemoveOption={() => undefined}
    />,
  )
}

describe('SwitchBranches', () => {
  it('muestra tres opciones por defecto, el selector de conector y el aviso sin conector', () => {
    const html = render('node_2', 2)

    expect(html).toContain('Opciones de SEGÚN')
    expect(html).toContain('aria-label="Conector de convergencia del paso 2"')
    expect(html).toContain('Sin conector')
    expect(html).toContain('aria-label="Etiqueta de la opción 1 del paso 2"')
    expect(html).toContain('aria-label="Etiqueta de la opción 2 del paso 2"')
    expect(html).toContain('aria-label="Etiqueta de la opción 3 del paso 2"')
    expect(html).toContain('placeholder="Opción 1"')
    expect(html).toContain('placeholder="Opción 2"')
    expect(html).toContain('placeholder="Opción 3"')
    expect(html).toContain('aria-label="Agregar opción al paso 2"')
    expect(html).toContain(
      'Elige un conector (círculo) posterior para unir todas las opciones.',
    )
    expect(html).toMatch(
      /aria-label="Conector de convergencia del paso 2"[^>]*>[\s\S]*?<option value="" selected="">/,
    )
    expect(html).toMatch(
      /aria-label="Destino de la opción 1 del paso 2"[^>]*>[\s\S]*?<option value="" selected="">/,
    )
    expect(html).not.toContain('value="node_6" selected=""')
  })

  it('excluye el propio paso y los conectores anteriores de los destinos', () => {
    const html = render('node_2', 2)

    expect(html).not.toContain('value="node_2"')
    expect(html).not.toContain('Paso 2 · Opción ==')
    expect(html).toContain('Paso 6 · C')
    expect(html).toContain('Paso 3 · Modo = 1')
    expect(html).toContain('Paso 7 · Fin')
  })

  it('refleja el conector elegido como convergencia por defecto de las opciones sin destino', () => {
    const html = render('node_2', 2, {
      connector: 'node_6',
      options: [
        { label: '"1"', target: 'node_3' },
        { label: '"2"' },
        { label: '"3"' },
      ],
    })

    expect(html).toContain(
      'Cada opción desciende a su bloque y converge en el conector.',
    )
    expect(html).toContain('value="&quot;1&quot;"')
    expect(html).toContain('value="&quot;2&quot;"')
    expect(html).toContain('value="&quot;3&quot;"')
    expect(html).toMatch(/Paso 6 · C \(conector\)/)
    // La opción 1 apunta al proceso; las demás muestran el conector por defecto.
    expect(html).toMatch(/aria-label="Destino de la opción 1 del paso 2"[^>]*>[\s\S]*?<option value="node_3" selected="">/)
    expect(html).toMatch(/aria-label="Destino de la opción 2 del paso 2"[^>]*>[\s\S]*?<option value="node_6" selected="">/)
    expect(html).toMatch(/aria-label="Destino de la opción 3 del paso 2"[^>]*>[\s\S]*?<option value="node_6" selected="">/)
    expect(html).toMatch(
      /aria-label="Conector de convergencia del paso 2"[^>]*>[\s\S]*?<option value="node_6" selected="">/,
    )
  })

  it('deshabilita eliminar cuando queda una sola opción', () => {
    const html = render('node_2', 2, {
      options: [{ label: 'Única' }],
    })

    expect(html).toContain('value="Única"')
    expect(html).toContain('aria-label="Eliminar opción 1 del paso 2"')
    expect(html).toMatch(/<button[^>]*aria-label="Eliminar opción 1 del paso 2"[^>]*disabled=""/)
  })

  it('omite etiquetas vacías y tolera un conector inexistente o anterior', () => {
    const html = renderToStaticMarkup(
      <SwitchBranches
        nodeId="node_6"
        stepNumber={6}
        steps={STEPS}
        connection={{ connector: 'node_2', options: [{ label: '' }, { label: 'Dos' }] }}
        onSelectConnector={() => undefined}
        onChangeOption={() => undefined}
        onAddOption={() => undefined}
        onRemoveOption={() => undefined}
      />,
    )

    expect(html).toContain('placeholder="Opción 1"')
    expect(html).toContain('value="Dos"')
    // No hay conectores posteriores al paso 6: el selector queda vacío.
    expect(html).toMatch(
      /aria-label="Conector de convergencia del paso 6"[^>]*>[\s\S]*?<option value="" selected="">/,
    )
    expect(html).not.toContain('Paso 6 · C')
    expect(html).toContain(
      'Elige un conector (círculo) posterior para unir todas las opciones.',
    )
  })
})
