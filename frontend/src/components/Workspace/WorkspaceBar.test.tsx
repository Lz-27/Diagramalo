import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../../domain/demoTemplate.ts'
import {
  buildSubprocessTrail,
  collectSubprocessTargetIds,
  createBlankDiagramDocument,
  type WorkspaceDiagramEntry,
} from '../../domain/workspace.ts'
import { WorkspaceBar, WorkspaceBarView } from './WorkspaceBar.tsx'

const noop = () => undefined

function renderView(
  diagrams: readonly WorkspaceDiagramEntry[],
  activeDiagramId: string,
  overrides: Partial<Parameters<typeof WorkspaceBarView>[0]> = {},
) {
  return renderToStaticMarkup(
    <WorkspaceBarView
      diagrams={diagrams}
      activeDiagramId={activeDiagramId}
      trail={buildSubprocessTrail(diagrams, activeDiagramId)}
      subprocessTargetIds={collectSubprocessTargetIds(diagrams)}
      editingId={null}
      renameDraft=""
      onSelectDiagram={noop}
      onCreate={noop}
      onDuplicate={noop}
      onDelete={noop}
      onStartRename={noop}
      onRenameDraftChange={noop}
      onCommitRename={noop}
      onCancelRename={noop}
      {...overrides}
    />,
  )
}

describe('WorkspaceBar', () => {
  it('muestra el diagrama demo inicial como pestaña activa', () => {
    const html = renderToStaticMarkup(<WorkspaceBar />)

    expect(html).toContain('aria-label="Diagramas del proyecto"')
    expect(html).toContain('role="tab"')
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('Flujo de referencia')
    expect(html).toContain('aria-label="Renombrar diagrama Flujo de referencia"')
    expect(html).toContain('aria-label="Duplicar diagrama Flujo de referencia"')
    expect(html).toContain('aria-label="Eliminar diagrama Flujo de referencia"')
    expect(html).toContain('aria-label="Crear nuevo diagrama"')
    expect(html).not.toContain('Ruta del subproceso')
  })

  it('deshabilita la eliminación cuando solo queda un diagrama', () => {
    const demo = createDemoTemplate()
    const html = renderView([{ id: 'diagram_1', document: demo }], 'diagram_1')

    const deleteButton =
      /<button[^>]*aria-label="Eliminar diagrama Flujo de referencia"[^>]*>/.exec(
        html,
      )?.[0] ?? ''
    expect(deleteButton).toContain('disabled=""')
    expect(html).toContain('Debe quedar al menos un diagrama en el proyecto')
  })

  it('distingue diagramas de subproceso y muestra la ruta con retorno', () => {
    const main = createDemoTemplate()
    main.meta.title = 'Proceso principal'
    main.nodes[4].type = 'predefined_process'
    main.nodes[4].subprocessId = 'sub'
    const sub = createBlankDiagramDocument('Validar datos')
    const diagrams: WorkspaceDiagramEntry[] = [
      { id: 'main', document: main },
      { id: 'sub', document: sub },
    ]

    const rootHtml = renderView(diagrams, 'main')
    expect(rootHtml.match(/role="tab"/g)).toHaveLength(2)
    expect(rootHtml).toContain('Proceso principal')
    expect(rootHtml).toContain('Validar datos')
    expect(rootHtml).toContain('ws-tab__badge')
    expect(rootHtml).toContain('Subproceso')
    expect(rootHtml).not.toContain('Ruta del subproceso')

    const subHtml = renderView(diagrams, 'sub')
    expect(subHtml).toContain('aria-label="Ruta del subproceso"')
    expect(subHtml).toContain('aria-current="page"')
    expect(subHtml).toContain('Volver a Proceso principal')
    expect(subHtml).toContain('Ir al diagrama')
    const deleteButton =
      /<button[^>]*aria-label="Eliminar diagrama Validar datos"[^>]*>/.exec(
        subHtml,
      )?.[0] ?? ''
    expect(deleteButton).not.toContain('disabled=""')
  })

  it('permite renombrar el diagrama activo con un campo en línea', () => {
    const demo = createDemoTemplate()
    const html = renderView(
      [{ id: 'diagram_1', document: demo }],
      'diagram_1',
      { editingId: 'diagram_1', renameDraft: 'Flujo editado' },
    )

    expect(html).toContain('aria-label="Nuevo nombre del diagrama Flujo de referencia"')
    expect(html).toContain('value="Flujo editado"')
    expect(html).not.toContain('aria-label="Renombrar diagrama Flujo de referencia"')
  })
})
