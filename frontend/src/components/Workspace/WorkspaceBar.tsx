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
  type WorkspaceTrailNode,
} from '../../domain/workspace.ts'
import { useDiagramStore } from '../../store/diagramStore.ts'
import type { PushToast } from '../Feedback/useToasts.ts'
import '../../styles/workspace.css'

export interface WorkspaceBarProps {
  pushToast?: PushToast
}

export interface WorkspaceBarViewProps {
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

  return (
    <section
      className="workspace-bar"
      aria-label="Espacio de trabajo del proyecto"
    >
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
          aria-label="Crear nuevo diagrama"
          title="Crear un diagrama nuevo en blanco"
          onClick={onCreate}
        >
          <i className="bi bi-plus-lg" aria-hidden="true"></i>
          <span>Nuevo diagrama</span>
        </button>
      </div>
    </section>
  )
}

/**
 * Franja del proyecto: pestañas para cambiar, crear, renombrar, duplicar o
 * eliminar diagramas, además de la ruta de navegación cuando el diagrama activo
 * es un subproceso invocado desde otro diagrama.
 */
export function WorkspaceBar({ pushToast }: WorkspaceBarProps) {
  const diagrams = useDiagramStore((state) => state.diagrams)
  const activeDiagramId = useDiagramStore((state) => state.activeDiagramId)
  const createDiagram = useDiagramStore((state) => state.createDiagram)
  const selectDiagram = useDiagramStore((state) => state.selectDiagram)
  const duplicateDiagram = useDiagramStore((state) => state.duplicateDiagram)
  const deleteDiagram = useDiagramStore((state) => state.deleteDiagram)
  const setTitle = useDiagramStore((state) => state.setTitle)

  const [renameState, setRenameState] = useState<{
    activeId: string
    diagramId: string | null
    draft: string
  }>({ activeId: activeDiagramId, diagramId: null, draft: '' })

  // Si el diagrama activo cambia por cualquier vía, se cancela la edición en curso.
  if (renameState.activeId !== activeDiagramId) {
    setRenameState({ activeId: activeDiagramId, diagramId: null, draft: '' })
  }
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

  function handleSelectDiagram(diagramId: string) {
    setRenameState({ activeId: activeDiagramId, diagramId: null, draft: '' })
    selectDiagram(diagramId)
  }

  function handleCreate() {
    setRenameState({ activeId: activeDiagramId, diagramId: null, draft: '' })
    const id = createDiagram()
    const created = useDiagramStore
      .getState()
      .diagrams.find((entry) => entry.id === id)
    const title = created?.document.meta.title ?? 'Nuevo diagrama'
    notify('success', 'Diagrama creado', `"${title}" está listo para editar.`)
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
      activeId: activeDiagramId,
      diagramId: diagramId,
      draft: currentTitle,
    })
  }

  function cancelRename() {
    setRenameState({ activeId: activeDiagramId, diagramId: null, draft: '' })
  }

  function commitRename() {
    const targetId = renameState.diagramId
    const next = renameState.draft.trim()
    setRenameState({ activeId: activeDiagramId, diagramId: null, draft: '' })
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
        setRenameState({ activeId: activeDiagramId, diagramId: editingId, draft: value })
      }
      onCommitRename={commitRename}
      onCancelRename={cancelRename}
    />
  )
}
