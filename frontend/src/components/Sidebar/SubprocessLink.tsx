import type { WorkspaceDiagramEntry } from '../../domain/workspace.ts'
import '../../styles/subprocess.css'

export interface SubprocessLinkProps {
  stepNumber: number
  subprocessId?: string
  diagrams: readonly WorkspaceDiagramEntry[]
  activeDiagramId: string
  onLink: (diagramId: string | null) => void
  onCreate: () => void
  onOpen: () => void
}

/**
 * Controles de subproceso para un paso `predefined_process`: enlazarlo a un
 * diagrama existente del proyecto, crear un diagrama nuevo o abrir el enlazado.
 */
export function SubprocessLink({
  stepNumber,
  subprocessId,
  diagrams,
  activeDiagramId,
  onLink,
  onCreate,
  onOpen,
}: SubprocessLinkProps) {
  const candidates = diagrams.filter((entry) => entry.id !== activeDiagramId)
  const linked = subprocessId
    ? candidates.find((entry) => entry.id === subprocessId)
    : undefined
  const linkedTitle = linked?.document.meta.title.trim() || 'Sin título'
  const linkedStepCount = linked?.document.nodes.length ?? 0
  const hasStaleLink = subprocessId !== undefined && linked === undefined

  return (
    <div
      className="subprocess-link"
      role="group"
      aria-label={`Subproceso del paso ${stepNumber}`}
    >
      <div className="subprocess-link__head">
        <i className="bi bi-box-arrow-in-down-right" aria-hidden="true"></i>
        <span>Subproceso / Subalgoritmo</span>
      </div>

      <div className="subprocess-link__row">
        <label className="subprocess-link__field">
          <span className="visually-hidden">
            Diagrama de subproceso del paso {stepNumber}
          </span>
          <select
            className="form-select form-select-sm subprocess-link__select"
            aria-label={`Diagrama de subproceso del paso ${stepNumber}`}
            title="Diagrama que ejecuta este paso como subproceso"
            value={linked?.id ?? ''}
            onChange={(event) => {
              const value = event.target.value
              onLink(value.length > 0 ? value : null)
            }}
          >
            <option value="">Sin subproceso enlazado</option>
            {candidates.map((entry) => {
              const title = entry.document.meta.title.trim() || 'Sin título'
              const count = entry.document.nodes.length
              return (
                <option key={entry.id} value={entry.id}>
                  {title} ({count} {count === 1 ? 'paso' : 'pasos'})
                </option>
              )
            })}
          </select>
        </label>

        {linked ? (
          <button
            type="button"
            className="btn btn-sm subprocess-link__open"
            aria-label={`Abrir subproceso del paso ${stepNumber}: ${linkedTitle}`}
            title={`Abrir el diagrama "${linkedTitle}"`}
            onClick={onOpen}
          >
            <i className="bi bi-box-arrow-up-right" aria-hidden="true"></i>
            <span>Abrir</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm subprocess-link__create"
            aria-label={`Crear subproceso del paso ${stepNumber}`}
            title="Crear un diagrama nuevo y enlazarlo a este paso"
            onClick={onCreate}
          >
            <i className="bi bi-plus-lg" aria-hidden="true"></i>
            <span>Crear</span>
          </button>
        )}
      </div>

      {linked ? (
        <p className="subprocess-link__hint">
          <i className="bi bi-link-45cf" aria-hidden="true"></i> Este paso invoca a{' '}
          <strong>{linkedTitle}</strong> ({linkedStepCount}{' '}
          {linkedStepCount === 1 ? 'paso' : 'pasos'}).
        </p>
      ) : hasStaleLink ? (
        <p className="subprocess-link__hint subprocess-link__hint--warning">
          <i className="bi bi-exclamation-triangle" aria-hidden="true"></i> El
          subproceso enlazado ya no existe en el proyecto. Elige otro diagrama o crea
          uno nuevo.
        </p>
      ) : (
        <p className="subprocess-link__hint">
          <i className="bi bi-info-circle" aria-hidden="true"></i> Elige un diagrama
          existente o crea uno nuevo para dividir este flujo en un subproceso.
        </p>
      )}
    </div>
  )
}
