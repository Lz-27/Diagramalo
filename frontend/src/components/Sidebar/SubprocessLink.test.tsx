import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../../domain/demoTemplate.ts'
import {
  createBlankDiagramDocument,
  type WorkspaceDiagramEntry,
} from '../../domain/workspace.ts'
import { SubprocessLink } from './SubprocessLink.tsx'

const noop = () => undefined

function makeDiagrams(): WorkspaceDiagramEntry[] {
  return [
    { id: 'main', document: createDemoTemplate() },
    { id: 'validate', document: createBlankDiagramDocument('Validar datos') },
    { id: 'notify', document: createBlankDiagramDocument('Notificar') },
  ]
}

describe('SubprocessLink', () => {
  it('ofrece los otros diagramas del proyecto y la opción de crear uno nuevo', () => {
    const html = renderToStaticMarkup(
      <SubprocessLink
        stepNumber={4}
        diagrams={makeDiagrams()}
        activeDiagramId="main"
        onLink={noop}
        onCreate={noop}
        onOpen={noop}
      />,
    )

    expect(html).toContain('aria-label="Subproceso del paso 4"')
    expect(html).toContain('Subproceso / Subalgoritmo')
    expect(html).toContain('Sin subproceso enlazado')
    expect(html).toContain('Validar datos (0 pasos)')
    expect(html).toContain('Notificar (0 pasos)')
    expect(html).not.toContain('Flujo de referencia (5 pasos)')
    expect(html).toContain('aria-label="Crear subproceso del paso 4"')
    expect(html).not.toContain('Abrir subproceso del paso 4')
    expect(html).toContain('dividir este flujo en un subproceso')
  })

  it('muestra el diagrama enlazado, sus pasos y la acción de abrirlo', () => {
    const diagrams = makeDiagrams()
    diagrams[1].document.nodes = createDemoTemplate().nodes
    const html = renderToStaticMarkup(
      <SubprocessLink
        stepNumber={4}
        subprocessId="validate"
        diagrams={diagrams}
        activeDiagramId="main"
        onLink={noop}
        onCreate={noop}
        onOpen={noop}
      />,
    )

    expect(html).toContain('aria-label="Abrir subproceso del paso 4: Validar datos"')
    expect(html).toContain('Validar datos (5 pasos)')
    expect(html).toContain('Este paso invoca a')
    expect(html).toContain('<strong>Validar datos</strong>')
    expect(html).toMatch(/<option value="validate"[^>]*selected=""/)
    expect(html).not.toContain('Crear subproceso del paso 4')
  })

  it('avisa cuando el enlace apunta a un diagrama que ya no existe', () => {
    const html = renderToStaticMarkup(
      <SubprocessLink
        stepNumber={2}
        subprocessId="eliminado"
        diagrams={makeDiagrams()}
        activeDiagramId="main"
        onLink={noop}
        onCreate={noop}
        onOpen={noop}
      />,
    )

    expect(html).toContain('El subproceso enlazado ya no existe en el proyecto')
    expect(html).toContain('aria-label="Crear subproceso del paso 2"')
    expect(html).not.toContain('Abrir subproceso del paso 2')
  })

  it('permite crear un subproceso aunque sea el único diagrama del proyecto', () => {
    const html = renderToStaticMarkup(
      <SubprocessLink
        stepNumber={1}
        diagrams={[{ id: 'main', document: createDemoTemplate() }]}
        activeDiagramId="main"
        onLink={noop}
        onCreate={noop}
        onOpen={noop}
      />,
    )

    expect(html).toContain('Sin subproceso enlazado')
    expect(html.match(/<option/g)).toHaveLength(1)
    expect(html).toContain('aria-label="Crear subproceso del paso 1"')
  })
})
