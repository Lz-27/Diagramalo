import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../shared/auth/useAuth.ts'
import { useDiagramStore } from '../store/diagramStore.ts'
import { TOOL_REGISTRY } from '../tools/toolRegistry.ts'
import {
  getToolStatusLabel,
  isToolUsable,
  type DiagramToolDefinition,
} from '../tools/types.ts'
import {
  projectActiveTitle,
  projectDiagramCount,
} from './dashboardUtils.ts'

function ToolQuickList() {
  return (
    <ul className="tool-quick-list">
      {TOOL_REGISTRY.map((tool: DiagramToolDefinition) => {
        const usable = isToolUsable(tool)
        return (
          <li key={tool.kind} className="tool-quick-list__item">
            <span className="tool-quick-list__icon" aria-hidden="true">
              <i className={`bi ${tool.icon}`}></i>
            </span>
            <div className="tool-quick-list__body">
              <span className="tool-quick-list__name">{tool.name}</span>
              <span className="tool-quick-list__status">
                {getToolStatusLabel(tool.status)}
              </span>
            </div>
            {usable ? (
              <Link to={tool.route} className="btn btn-primary tool-quick-list__cta">
                Abrir
                <i className="bi bi-arrow-right" aria-hidden="true"></i>
              </Link>
            ) : (
              <button
                type="button"
                className="btn tool-quick-list__cta tool-quick-list__cta--soon"
                disabled
                title="Disponible en una próxima fase"
              >
                Próximamente
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Panel de proyectos: crear, abrir, renombrar y eliminar proyectos locales. */
export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const projects = useDiagramStore((state) => state.projects)
  const activeProjectId = useDiagramStore((state) => state.activeProjectId)
  const createProject = useDiagramStore((state) => state.createProject)
  const renameProject = useDiagramStore((state) => state.renameProject)
  const deleteProject = useDiagramStore((state) => state.deleteProject)

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const firstName = user?.fullName.trim().split(/\s+/)[0] ?? ''

  function handleCreateProject() {
    setError(null)
    const id = createProject()
    navigate(`/app/p/${id}`)
  }

  function startRename(projectId: string, name: string) {
    setRenamingId(projectId)
    setRenameDraft(name)
    setConfirmingDeleteId(null)
  }

  function handleRenameSubmit(event: FormEvent<HTMLFormElement>, projectId: string) {
    event.preventDefault()
    if (!renameDraft.trim()) {
      setError('El nombre del proyecto no puede estar vacío.')
      return
    }
    renameProject(projectId, renameDraft.trim())
    setRenamingId(null)
    setError(null)
  }

  function handleDelete(projectId: string) {
    const removed = deleteProject(projectId)
    setConfirmingDeleteId(null)
    if (!removed) {
      setError('No se puede eliminar el último proyecto: debe quedar al menos uno.')
    }
  }

  return (
    <div className="app-page">
      <section className="app-hero" aria-labelledby="dashboard-title">
        <div>
          <span className="app-eyebrow">Panel de trabajo</span>
          <h1 className="app-title" id="dashboard-title">
            {firstName ? `Hola, ${firstName}` : 'Mis proyectos'}
          </h1>
          <p className="app-lead">
            Tus proyectos se guardan en este navegador. Crea uno nuevo o continúa
            editando donde lo dejaste.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary app-primary-btn"
          onClick={handleCreateProject}
        >
          <i className="bi bi-plus-lg" aria-hidden="true"></i>
          Nuevo proyecto
        </button>
      </section>

      {error && (
        <div className="app-alert app-alert--error" role="alert">
          <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
          <span>{error}</span>
        </div>
      )}

      <section className="app-section" aria-labelledby="projects-title">
        <div className="app-section__head">
          <h2 className="app-section__title" id="projects-title">
            Proyectos ({projects.length})
          </h2>
        </div>

        <ul className="project-grid">
          {projects.map((project) => {
            const isActive = project.id === activeProjectId
            const isRenaming = renamingId === project.id
            const isConfirming = confirmingDeleteId === project.id
            const diagramCount = projectDiagramCount(project)
            return (
              <li key={project.id} className="project-grid__item">
                <article
                  className={`project-card${isActive ? ' project-card--active' : ''}`}
                >
                  <div className="project-card__top">
                    <span className="project-card__icon" aria-hidden="true">
                      <i className="bi bi-diagram-3"></i>
                    </span>
                    {isActive && (
                      <span className="project-card__badge">Proyecto activo</span>
                    )}
                  </div>

                  {isRenaming ? (
                    <form
                      className="project-card__rename"
                      onSubmit={(event) => handleRenameSubmit(event, project.id)}
                    >
                      <label className="visually-hidden" htmlFor={`rename-${project.id}`}>
                        Nuevo nombre del proyecto
                      </label>
                      <input
                        id={`rename-${project.id}`}
                        type="text"
                        className="form-control project-card__rename-input"
                        value={renameDraft}
                        maxLength={80}
                        autoFocus
                        onChange={(event) => setRenameDraft(event.target.value)}
                      />
                      <div className="project-card__rename-actions">
                        <button type="submit" className="btn btn-primary btn-sm">
                          Guardar
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm project-card__ghost-btn"
                          onClick={() => setRenamingId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  ) : (
                    <h3 className="project-card__title">{project.name}</h3>
                  )}

                  <p className="project-card__meta">
                    {diagramCount} {diagramCount === 1 ? 'diagrama' : 'diagramas'} ·{' '}
                    {projectActiveTitle(project)}
                  </p>

                  <div className="project-card__actions">
                    <Link
                      to={`/app/p/${project.id}`}
                      className="btn btn-primary project-card__open"
                    >
                      Abrir en el editor
                      <i className="bi bi-arrow-right" aria-hidden="true"></i>
                    </Link>
                    <button
                      type="button"
                      className="project-card__icon-btn"
                      aria-label={`Renombrar ${project.name}`}
                      title="Renombrar proyecto"
                      onClick={() => startRename(project.id, project.name)}
                    >
                      <i className="bi bi-pencil" aria-hidden="true"></i>
                    </button>
                    <button
                      type="button"
                      className="project-card__icon-btn project-card__icon-btn--danger"
                      aria-label={`Eliminar ${project.name}`}
                      title={
                        projects.length <= 1
                          ? 'Debe quedar al menos un proyecto'
                          : 'Eliminar proyecto'
                      }
                      disabled={projects.length <= 1}
                      onClick={() => setConfirmingDeleteId(project.id)}
                    >
                      <i className="bi bi-trash3" aria-hidden="true"></i>
                    </button>
                  </div>

                  {isConfirming && (
                    <div className="project-card__confirm" role="alertdialog" aria-label="Confirmar eliminación">
                      <p>¿Eliminar «{project.name}» y todos sus diagramas?</p>
                      <div className="project-card__confirm-actions">
                        <button
                          type="button"
                          className="btn btn-sm project-card__danger-btn"
                          onClick={() => handleDelete(project.id)}
                        >
                          Sí, eliminar
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm project-card__ghost-btn"
                          onClick={() => setConfirmingDeleteId(null)}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="app-section" aria-labelledby="tools-title">
        <div className="app-section__head">
          <h2 className="app-section__title" id="tools-title">
            Herramientas de la suite
          </h2>
        </div>
        <ToolQuickList />
      </section>

      <section className="app-section" aria-labelledby="account-shortcut-title">
        <div className="app-shortcut">
          <div>
            <h2 className="app-shortcut__title" id="account-shortcut-title">
              Cuenta y apariencia
            </h2>
            <p className="app-shortcut__text">
              Edita tu nombre, identificador, contraseña y tema de interfaz desde tu
              perfil.
            </p>
          </div>
          <Link to="/app/perfil" className="btn app-secondary-btn">
            <i className="bi bi-person-circle" aria-hidden="true"></i>
            Ir a mi perfil
          </Link>
        </div>
      </section>
    </div>
  )
}
