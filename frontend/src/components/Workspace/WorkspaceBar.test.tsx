import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createDemoTemplate } from '../../domain/demoTemplate.ts'
import {
  DEFAULT_PROJECT_ID,
  DEFAULT_PROJECT_NAME,
  buildSubprocessTrail,
  collectSubprocessTargetIds,
  createBlankDiagramDocument,
  createWorkspaceProject,
  type WorkspaceDiagramEntry,
  type WorkspaceProject,
} from '../../domain/workspace.ts'
import { WorkspaceBar, WorkspaceBarView } from './WorkspaceBar.tsx'

const noop = () => undefined

function renderView(
  diagrams: readonly WorkspaceDiagramEntry[],
  activeDiagramId: string,
  overrides: Partial<Parameters<typeof WorkspaceBarView>[0]> = {},
) {
  const projects: readonly WorkspaceProject[] = overrides.projects ?? [
    createWorkspaceProject(
      DEFAULT_PROJECT_ID,
      DEFAULT_PROJECT_NAME,
      diagrams,
      activeDiagramId,
    ),
  ]
  return renderToStaticMarkup(
    <WorkspaceBarView
      projects={projects}
      activeProjectId={overrides.activeProjectId ?? DEFAULT_PROJECT_ID}
      projectEditingId={null}
      projectRenameDraft=""
      onSelectProject={noop}
      onCreateProject={noop}
      onDeleteProject={noop}
      onStartProjectRename={noop}
      onProjectRenameDraftChange={noop}
      onCommitProjectRename={noop}
      onCancelProjectRename={noop}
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
  it('muestra el proyecto y el diagrama demo inicial como pestañas activas', () => {
    const html = renderToStaticMarkup(<WorkspaceBar />)

    expect(html).toContain('aria-label="Proyectos"')
    expect(html).toContain('Proyecto 1')
    expect(html).toContain('role="tab"')
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('aria-label="Diagramas del proyecto"')
    expect(html).toContain('Flujo de referencia')
    expect(html).toContain('aria-label="Renombrar diagrama Flujo de referencia"')
    expect(html).toContain('aria-label="Duplicar diagrama Flujo de referencia"')
    expect(html).toContain('aria-label="Eliminar diagrama Flujo de referencia"')
    expect(html).toContain('aria-label="Agregar diagrama"')
    expect(html).toContain('Agregar diagrama')
    expect(html).toContain('aria-label="Crear nuevo proyecto"')
    expect(html).toContain('Nuevo proyecto')
    expect(html).not.toContain('Nuevo diagrama')
    expect(html).not.toContain('Ruta del subproceso')
  })

  it('deshabilita la eliminación cuando solo queda un diagrama o un proyecto', () => {
    const demo = createDemoTemplate()
    const html = renderView([{ id: 'diagram_1', document: demo }], 'diagram_1')

    const deleteButton =
      /<button[^>]*aria-label="Eliminar diagrama Flujo de referencia"[^>]*>/.exec(
        html,
      )?.[0] ?? ''
    expect(deleteButton).toContain('disabled=""')
    expect(html).toContain('Debe quedar al menos un diagrama en el proyecto')
    const deleteProjectButton =
      /<button[^>]*aria-label="Eliminar proyecto Proyecto 1"[^>]*>/.exec(html)?.[0] ??
      ''
    expect(deleteProjectButton).toContain('disabled=""')
    expect(html).toContain('Debe quedar al menos un proyecto')
  })

  it('cambia entre proyectos independientes y muestra sus diagramas', () => {
    const demo = createDemoTemplate()
    const projects: WorkspaceProject[] = [
      createWorkspaceProject(
        'project_1',
        'Proyecto 1',
        [{ id: 'diagram_1', document: demo }],
        'diagram_1',
      ),
      createWorkspaceProject(
        'project_2',
        'Facturación',
        [
          { id: 'diagram_1', document: createBlankDiagramDocument('Diagrama 1') },
          { id: 'diagram_2', document: createBlankDiagramDocument('Detalle') },
        ],
        'diagram_2',
      ),
    ]

    const html = renderView(projects[1].diagrams, 'diagram_2', {
      projects,
      activeProjectId: 'project_2',
    })

    expect(html).toContain('title="Proyecto 1 · 1 diagrama"')
    expect(html).toContain('title="Facturación · 2 diagramas"')
    expect(html).toContain('aria-label="2 diagramas"')
    expect(html).toContain('aria-label="Renombrar proyecto Facturación"')
    expect(html).toContain('aria-label="Eliminar proyecto Facturación"')

    const activeProjectTab =
      /<button[^>]*title="Facturación · 2 diagramas"[^>]*>/.exec(html)?.[0] ?? ''
    expect(activeProjectTab).toContain('aria-selected="true"')
    const otherProjectTab =
      /<button[^>]*title="Proyecto 1 · 1 diagrama"[^>]*>/.exec(html)?.[0] ?? ''
    expect(otherProjectTab).toContain('aria-selected="false"')
    const deleteActiveProject =
      /<button[^>]*aria-label="Eliminar proyecto Facturación"[^>]*>/.exec(html)?.[0] ??
      ''
    expect(deleteActiveProject).not.toContain('disabled=""')
    expect(html).toContain('Detalle')
    expect(html).not.toContain('Flujo de referencia')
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
    expect(rootHtml.match(/role="tab"/g)).toHaveLength(3)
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

  it('permite renombrar el proyecto activo con un campo en línea', () => {
    const demo = createDemoTemplate()
    const html = renderView(
      [{ id: 'diagram_1', document: demo }],
      'diagram_1',
      { projectEditingId: 'project_1', projectRenameDraft: 'Facturación' },
    )

    expect(html).toContain('aria-label="Nuevo nombre del proyecto Proyecto 1"')
    expect(html).toContain('value="Facturación"')
    expect(html).not.toContain('aria-label="Renombrar proyecto Proyecto 1"')
    expect(html).not.toContain('aria-label="Eliminar proyecto Proyecto 1"')
  })
})
