import {
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import {
  buildSubprocessTrail,
  collectSubprocessTargetIds,
  type WorkspaceDiagramEntry,
  type WorkspaceProject,
  type WorkspaceTrailNode,
} from '../../domain/workspace.ts'
import { useDiagramStore } from '../../store/diagramStore.ts'
import type { PushToast } from '../Feedback/useToasts.ts'
import '../../styles/workspace.css'

export interface WorkspaceBarProps {
  pushToast?: PushToast
}

export interface WorkspaceBarViewProps {
  projects: readonly WorkspaceProject[]
  activeProjectId: string
  projectEditingId: string | null
  projectRenameDraft: string
  onSelectProject: (projectId: string) => void
  onCreateProject: () => void
  onDeleteProject: (projectId: string) => void
  onStartProjectRename: (projectId: string, currentName: string) => void
  onProjectRenameDraftChange: (value: string) => void
  onCommitProjectRename: () => void
  onCancelProjectRename: () => void
  diagrams: readonly WorkspaceDiagramEntry[]
  activeDiagramId: string
  trail: readonly WorkspaceTrailNode[]
  subprocessTargetIds: ReadonlySet<string>
  editingId: string | null
  renameDraft: string
  onSelectDiagram: (diagramId: string) => void
  onCreate: () => void
  onDuplicate: () => void
  onDelete: () => void
  onStartRename: (diagramId: string, currentTitle: string) => void
  onRenameDraftChange: (value: string) => void
  onCommitRename: () => void
  onCancelRename: () => void
}

export function WorkspaceBarView({
  projects,
  activeProjectId,
  projectEditingId,
  projectRenameDraft,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onStartProjectRename,
  onProjectRenameDraftChange,
  onCommitProjectRename,
  onCancelProjectRename,
  diagrams,
  activeDiagramId,
  trail,
  subprocessTargetIds,
  editingId,
  renameDraft,
  onSelectDiagram,
  onCreate,
  onDuplicate,
  onDelete,
  onStartRename,
  onRenameDraftChange,
  onCommitRename,
  onCancelRename,
}: WorkspaceBarViewProps) {
  const parentCrumb = trail.length > 1 ? trail[trail.length - 2] : undefined

  function handleRenameKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancelRename()
    }
  }

  function handleRenameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onCommitRename()
  }

  function handleProjectRenameKeyDown(
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancelProjectRename()
    }
  }

  function handleProjectRenameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onCommitProjectRename()
  }

  return (
    <section
      className="workspace-bar"
      aria-label="Espacio de trabajo del proyecto"
    >
      <div
        className="workspace-bar__projects"
        role="tablist"
        aria-label="Proyectos"
      >
        {projects.map((project) => {
          const name = project.name.trim() || 'Proyecto sin título'
          const isActive = project.id === activeProjectId
          const isEditing = projectEditingId === project.id
          const diagramCount = project.diagrams.length

          return (
            <div
              key={project.id}
              className={`ws-project${isActive ? ' is-active' : ''}`}
              role="presentation"
            >
              {isEditing ? (
                <form
                  className="ws-project__rename"
                  onSubmit={handleProjectRenameSubmit}
                >
                  <input
                    type="text"
                    className="ws-project__rename-input"
                    aria-label={`Nuevo nombre del proyecto ${name}`}
                    value={projectRenameDraft}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) =>
                      onProjectRenameDraftChange(event.target.value)
                    }
                    onBlur={onCommitProjectRename}
                    onKeyDown={handleProjectRenameKeyDown}
                  />
                </form>
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className="ws-project__button"
                  title={`${name} · ${diagramCount} ${
                    diagramCount === 1 ? 'diagrama' : 'diagramas'
                  }`}
                  onClick={() => onSelectProject(project.id)}
                >
                  <i
                    className={`bi ${
                      isActive ? 'bi-folder2-open' : 'bi-folder'
                    } ws-project__icon`}
                    aria-hidden="true"
                  ></i>
                  <span className="ws-project__name">{name}</span>
                  <span
                    className="ws-project__count"
                    aria-label={`${diagramCount} ${
                      diagramCount === 1 ? 'diagrama' : 'diagramas'
                    }`}
                  >
                    {diagramCount}
                  </span>
                </button>
              )}

              {isActive && !isEditing ? (
                <div
                  className="ws-project__actions"
                  role="group"
                  aria-label={`Acciones del proyecto ${name}`}
                >
                  <button
                    type="button"
                    className="ws-tab__icon-btn"
                    aria-label={`Renombrar proyecto ${name}`}
                    title="Renombrar proyecto"
                    onClick={() => onStartProjectRename(project.id, project.name)}
                  >
                    <i className="bi bi-pencil" aria-hidden="true"></i>
                  </button>
                  <button
                    type="button"
                    className="ws-tab__icon-btn ws-tab__icon-btn--danger"
                    aria-label={`Eliminar proyecto ${name}`}
                    title={
                      projects.length <= 1
                        ? 'Debe quedar al menos un proyecto'
                        : 'Eliminar proyecto'
                    }
                    disabled={projects.length <= 1}
                    onClick={() => onDeleteProject(project.id)}
                  >
                    <i className="bi bi-trash3" aria-hidden="true"></i>
                  </button>
                </div>
              ) : null}
            </div>
          )
        })}

        <button
          type="button"
          className="ws-add ws-add--project"
          aria-label="Crear nuevo proyecto"
          title="Crear un proyecto independiente con su propio espacio de diagramas"
          onClick={onCreateProject}
        >
          <i className="bi bi-folder-plus" aria-hidden="true"></i>
          <span>Nuevo proyecto</span>
        </button>
      </div>

      <div className="workspace-bar__diagrams">
        {trail.length > 1 ? (
          <nav className="workspace-bar__trail" aria-label="Ruta del subproceso">
            <i
              className="bi bi-signpost-split workspace-bar__trail-icon"
              aria-hidden="true"
            ></i>
            {trail.map((crumb, index) => {
              const isCurrent = index === trail.length - 1
              const title = crumb.title.trim() || 'Sin título'
              return (
                <span className="ws-trail__item" key={crumb.id}>
                  {index > 0 ? (
                    <i
                      className="bi bi-chevron-right ws-trail__sep"
                      aria-hidden="true"
                    ></i>
                  ) : null}
                  {isCurrent ? (
                    <span
                      className="ws-trail__crumb ws-trail__crumb--current"
                      aria-current="page"
                      title={title}
                    >
                      {title}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="ws-trail__crumb"
                      title={`Ir al diagrama "${title}"`}
                      onClick={() => onSelectDiagram(crumb.id)}
                    >
                      {title}
                    </button>
                  )}
                </span>
              )
            })}
            {parentCrumb ? (
              <button
                type="button"
                className="ws-trail__back"
                title={`Volver a "${parentCrumb.title.trim() || 'Sin título'}"`}
                onClick={() => onSelectDiagram(parentCrumb.id)}
              >
                <i className="bi bi-arrow-left" aria-hidden="true"></i>
                <span>Volver a {parentCrumb.title.trim() || 'Sin título'}</span>
              </button>
            ) : null}
          </nav>
        ) : null}

        <div
          className="workspace-bar__tabs"
          role="tablist"
          aria-label="Diagramas del proyecto"
        >
          {diagrams.map((entry) => {
            const title = entry.document.meta.title.trim() || 'Sin título'
            const isActive = entry.id === activeDiagramId
            const isSubprocess = subprocessTargetIds.has(entry.id)
            const isEditing = editingId === entry.id
            const stepCount = entry.document.nodes.length

            return (
              <div
                key={entry.id}
                className={`ws-tab${isActive ? ' is-active' : ''}`}
                role="presentation"
              >
                {isEditing ? (
                  <form className="ws-tab__rename" onSubmit={handleRenameSubmit}>
                    <input
                      type="text"
                      className="ws-tab__rename-input"
                      aria-label={`Nuevo nombre del diagrama ${title}`}
                      value={renameDraft}
                      autoFocus
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(event) => onRenameDraftChange(event.target.value)}
                      onBlur={onCommitRename}
                      onKeyDown={handleRenameKeyDown}
                    />
                  </form>
                ) : (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className="ws-tab__button"
                    title={`${title} · ${stepCount} ${stepCount === 1 ? 'paso' : 'pasos'}${isSubprocess ? ' · Subproceso' : ''}`}
                    onClick={() => onSelectDiagram(entry.id)}
                  >
                    <i
                      className={`bi ${
                        isSubprocess
                          ? 'bi-box-arrow-in-down-right'
                          : 'bi-diagram-3'
                      } ws-tab__icon`}
                      aria-hidden="true"
                    ></i>
                    <span className="ws-tab__title">{title}</span>
                    {isSubprocess ? (
                      <span className="ws-tab__badge">Subproceso</span>
                    ) : null}
                  </button>
                )}

                {isActive && !isEditing ? (
                  <div
                    className="ws-tab__actions"
                    role="group"
                    aria-label={`Acciones del diagrama ${title}`}
                  >
                    <button
                      type="button"
                      className="ws-tab__icon-btn"
                      aria-label={`Renombrar diagrama ${title}`}
                      title="Renombrar diagrama"
                      onClick={() => onStartRename(entry.id, entry.document.meta.title)}
                    >
                      <i className="bi bi-pencil" aria-hidden="true"></i>
                    </button>
                    <button
                      type="button"
                      className="ws-tab__icon-btn"
                      aria-label={`Duplicar diagrama ${title}`}
                      title="Duplicar diagrama"
                      onClick={onDuplicate}
                    >
                      <i className="bi bi-files" aria-hidden="true"></i>
                    </button>
                    <button
                      type="button"
                      className="ws-tab__icon-btn ws-tab__icon-btn--danger"
                      aria-label={`Eliminar diagrama ${title}`}
                      title={
                        diagrams.length <= 1
                          ? 'Debe quedar al menos un diagrama en el proyecto'
                          : 'Eliminar diagrama'
                      }
                      disabled={diagrams.length <= 1}
                      onClick={onDelete}
                    >
                      <i className="bi bi-trash3" aria-hidden="true"></i>
                    </button>
                  </div>
                ) : null}
              </div>
            )
          })}

          <button
            type="button"
            className="ws-add"
            aria-label="Agregar diagrama"
            title="Agregar un diagrama en blanco al proyecto actual"
            onClick={onCreate}
          >
            <i className="bi bi-plus-lg" aria-hidden="true"></i>
            <span>Agregar diagrama</span>
          </button>
        </div>
      </div>
    </section>
  )
}

/**
 * Franja del espacio de trabajo: pestañas para cambiar, crear, renombrar o
 * eliminar proyectos independientes; dentro del proyecto activo, pestañas para
 * sus diagramas y la ruta de navegación de subprocesos.
 */
export function WorkspaceBar({ pushToast }: WorkspaceBarProps) {
  const projects = useDiagramStore((state) => state.projects)
  const activeProjectId = useDiagramStore((state) => state.activeProjectId)
  const diagrams = useDiagramStore((state) => state.diagrams)
  const activeDiagramId = useDiagramStore((state) => state.activeDiagramId)
  const createProject = useDiagramStore((state) => state.createProject)
  const selectProject = useDiagramStore((state) => state.selectProject)
  const renameProject = useDiagramStore((state) => state.renameProject)
  const deleteProject = useDiagramStore((state) => state.deleteProject)
  const createDiagram = useDiagramStore((state) => state.createDiagram)
  const selectDiagram = useDiagramStore((state) => state.selectDiagram)
  const duplicateDiagram = useDiagramStore((state) => state.duplicateDiagram)
  const deleteDiagram = useDiagramStore((state) => state.deleteDiagram)
  const setTitle = useDiagramStore((state) => state.setTitle)

  const [projectRenameState, setProjectRenameState] = useState<{
    activeProjectId: string
    projectId: string | null
    draft: string
  }>({ activeProjectId, projectId: null, draft: '' })

  const [renameState, setRenameState] = useState<{
    scopeKey: string
    diagramId: string | null
    draft: string
  }>({
    scopeKey: `${activeProjectId}:${activeDiagramId}`,
    diagramId: null,
    draft: '',
  })

  const scopeKey = `${activeProjectId}:${activeDiagramId}`

  // Si cambia el proyecto activo, se cancela cualquier edición en curso.
  if (projectRenameState.activeProjectId !== activeProjectId) {
    setProjectRenameState({
      activeProjectId,
      projectId: null,
      draft: '',
    })
  }
  if (renameState.scopeKey !== scopeKey) {
    setRenameState({ scopeKey, diagramId: null, draft: '' })
  }

  const projectEditingId = projectRenameState.projectId
  const projectRenameDraft = projectRenameState.draft
  const editingId = renameState.diagramId
  const renameDraft = renameState.draft

  const trail = useMemo(
    () => buildSubprocessTrail(diagrams, activeDiagramId),
    [activeDiagramId, diagrams],
  )
  const subprocessTargetIds = useMemo(
    () => collectSubprocessTargetIds(diagrams),
    [diagrams],
  )

  function notify(kind: 'success' | 'info' | 'error', title: string, detail?: string) {
    pushToast?.(kind, title, detail)
  }

  function resetDiagramRename() {
    setRenameState({ scopeKey, diagramId: null, draft: '' })
  }

  function resetProjectRename() {
    setProjectRenameState({ activeProjectId, projectId: null, draft: '' })
  }

  function handleSelectProject(projectId: string) {
    resetProjectRename()
    resetDiagramRename()
    selectProject(projectId)
  }

  function handleCreateProject() {
    resetProjectRename()
    resetDiagramRename()
    const id = createProject()
    const created = useDiagramStore
      .getState()
      .projects.find((project) => project.id === id)
    const name = created?.name.trim() || 'Proyecto'
    notify(
      'success',
      'Proyecto creado',
      `"${name}" tiene su propio espacio de diagramas.`,
    )
  }

  function handleDeleteProject(projectId: string) {
    const state = useDiagramStore.getState()
    if (state.projects.length <= 1) {
      return
    }
    const project = state.projects.find((entry) => entry.id === projectId)
    if (!project) {
      return
    }
    const name = project.name.trim() || 'Proyecto sin título'
    const count = project.diagrams.length
    const diagramsLabel = `${count} ${count === 1 ? 'diagrama' : 'diagramas'}`
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `¿Eliminar el proyecto "${name}"? Se eliminarán ${diagramsLabel} y sus enlaces de subproceso.`,
      )
    ) {
      return
    }
    resetProjectRename()
    resetDiagramRename()
    if (deleteProject(projectId)) {
      notify(
        'info',
        'Proyecto eliminado',
        `Se eliminó "${name}" (${diagramsLabel}).`,
      )
    }
  }

  function startProjectRename(projectId: string, currentName: string) {
    resetDiagramRename()
    setProjectRenameState({
      activeProjectId,
      projectId,
      draft: currentName,
    })
  }

  function cancelProjectRename() {
    resetProjectRename()
  }

  function commitProjectRename() {
    const targetId = projectRenameState.projectId
    const next = projectRenameState.draft.trim()
    resetProjectRename()
    if (!targetId || next.length === 0) {
      return
    }
    if (renameProject(targetId, next)) {
      notify('success', 'Proyecto renombrado', `Ahora se llama "${next}".`)
    }
  }

  function handleSelectDiagram(diagramId: string) {
    resetDiagramRename()
    selectDiagram(diagramId)
  }

  function handleCreate() {
    resetDiagramRename()
    const id = createDiagram()
    const created = useDiagramStore
      .getState()
      .diagrams.find((entry) => entry.id === id)
    const title = created?.document.meta.title ?? 'Diagrama'
    notify(
      'success',
      'Diagrama agregado',
      `"${title}" está listo para editar en el proyecto actual.`,
    )
  }

  function handleDuplicate() {
    const sourceTitle =
      useDiagramStore.getState().document.meta.title.trim() || 'Diagrama'
    const id = duplicateDiagram()
    if (!id) {
      notify('error', 'No se pudo duplicar', 'El diagrama actual ya no existe.')
      return
    }
    const copy = useDiagramStore
      .getState()
      .diagrams.find((entry) => entry.id === id)
    notify(
      'success',
      'Diagrama duplicado',
      `Se creó "${copy?.document.meta.title ?? sourceTitle}" como copia independiente.`,
    )
  }

  function handleDelete() {
    const state = useDiagramStore.getState()
    const current = state.diagrams.find((entry) => entry.id === state.activeDiagramId)
    if (!current || state.diagrams.length <= 1) {
      return
    }
    const title = current.document.meta.title.trim() || 'Sin título'
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `¿Eliminar el diagrama "${title}"? Los pasos que lo invocaban como subproceso quedarán sin enlace.`,
      )
    ) {
      return
    }
    if (deleteDiagram(current.id)) {
      notify(
        'info',
        'Diagrama eliminado',
        `Se eliminó "${title}". Los enlaces de subproceso que lo apuntaban se limpiaron.`,
      )
    }
  }

  function startRename(diagramId: string, currentTitle: string) {
    setRenameState({
      scopeKey,
      diagramId,
      draft: currentTitle,
    })
  }

  function cancelRename() {
    resetDiagramRename()
  }

  function commitRename() {
    const targetId = renameState.diagramId
    const next = renameState.draft.trim()
    resetDiagramRename()
    if (!targetId || next.length === 0) {
      return
    }
    if (useDiagramStore.getState().activeDiagramId === targetId) {
      setTitle(next)
      notify('success', 'Diagrama renombrado', `Ahora se llama "${next}".`)
    }
  }

  return (
    <WorkspaceBarView
      projects={projects}
      activeProjectId={activeProjectId}
      projectEditingId={projectEditingId}
      projectRenameDraft={projectRenameDraft}
      onSelectProject={handleSelectProject}
      onCreateProject={handleCreateProject}
      onDeleteProject={handleDeleteProject}
      onStartProjectRename={startProjectRename}
      onProjectRenameDraftChange={(value) =>
        setProjectRenameState({
          activeProjectId,
          projectId: projectEditingId,
          draft: value,
        })
      }
      onCommitProjectRename={commitProjectRename}
      onCancelProjectRename={cancelProjectRename}
      diagrams={diagrams}
      activeDiagramId={activeDiagramId}
      trail={trail}
      subprocessTargetIds={subprocessTargetIds}
      editingId={editingId}
      renameDraft={renameDraft}
      onSelectDiagram={handleSelectDiagram}
      onCreate={handleCreate}
      onDuplicate={handleDuplicate}
      onDelete={handleDelete}
      onStartRename={startRename}
      onRenameDraftChange={(value) =>
        setRenameState({ scopeKey, diagramId: editingId, draft: value })
      }
      onCommitRename={commitRename}
      onCancelRename={cancelRename}
    />
  )
}
