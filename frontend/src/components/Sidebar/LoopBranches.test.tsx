import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { DiagramNode } from '../../domain/ir.ts'
import { LoopBranches } from './LoopBranches.tsx'

function node(
  id: string,
  order: number,
  type: DiagramNode['type'],
  label: string,
): DiagramNode {
  return { id, order, type, label, x: 0, y: 0, width: 180, height: 72 }
}

const STEPS: readonly DiagramNode[] = [
  node('n1', 0, 'terminator', 'Inicio'),
  node('n2', 1, 'while_loop', 'Mas_Dato == 1'),
  node('n3', 2, 'process', 'Leer registro'),
  node('n4', 3, 'connector', 'A'),
  node('n5', 4, 'terminator', 'Fin'),
]

describe('LoopBranches', () => {
  it('lista solo los conectores del diagrama como destinos del ciclo', () => {
    const html = renderToStaticMarkup(
      <LoopBranches
        nodeId="n2"
        nodeType="while_loop"
        stepNumber={2}
        steps={STEPS}
        loop={undefined}
        onSelectConnector={() => undefined}
      />,
    )

    expect(html).toContain('Rutas del ciclo del paso 2')
    expect(html).toContain('Conector del ciclo MIENTRAS')
    expect(html).toContain('aria-label="Conector del ciclo del paso 2"')
    expect(html.match(/<option value=/g)).toHaveLength(2)
    expect(html).toContain('<option value="n4">Paso 4 · A</option>')
    expect(html).toContain('su salida inferior lleva la etiqueta No')
  })

  it('marca el conector configurado y adapta el texto a PARA y HACER MIENTRAS', () => {
    const forHtml = renderToStaticMarkup(
      <LoopBranches
        nodeId="n2"
        nodeType="for_loop"
        stepNumber={2}
        steps={STEPS}
        loop={{ connector: 'n4' }}
        onSelectConnector={() => undefined}
      />,
    )
    expect(forHtml).toContain('Conector del ciclo PARA')
    expect(forHtml).toContain('<option value="n4" selected="">')

    const doWhileHtml = renderToStaticMarkup(
      <LoopBranches
        nodeId="n2"
        nodeType="do_while_loop"
        stepNumber={2}
        steps={STEPS}
        loop={{ connector: 'n3' }}
        onSelectConnector={() => undefined}
      />,
    )
    expect(doWhileHtml).toContain('Conector del ciclo HACER MIENTRAS')
    expect(doWhileHtml).toContain('Conector inicial')
    expect(doWhileHtml).not.toContain('<option value="n3" selected="">')
    expect(doWhileHtml).toContain('<option value="" selected="">Sin conector</option>')
  })
})
