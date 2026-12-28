import {
  useContext,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { AuthContext } from '../../shared/auth/AuthContext.ts'
import { UserMenu } from '../../shared/auth/UserMenu.tsx'
import { ThemeSwitcher } from '../../shared/theme/ThemeSwitcher.tsx'
import {
  isProjectsSnapshotPayload,
  isWorkspaceSnapshotPayload,
} from '../../domain/workspace.ts'
import { THEME_IDS, THEMES } from '../../domain/themes.ts'
import {
  downloadBlob,
  downloadText,
  slugifyFilename,
} from '../../lib/download.ts'
import {
  EXPORT_LABELS,
  requestExport,
  type ExportFormat,
} from '../../lib/exportClient.ts'
import { useDiagramStore } from '../../store/diagramStore.ts'
import type { PushToast } from '../Feedback/useToasts.ts'
import '../../styles/toolbar.css'

const MAX_IMPORT_BYTES = 5 * 1024 * 1024

export interface TopBarProps {
  pushToast: PushToast
}

/**
 * Barra superior del constructor: título editable, orientación, tema, carga
 * de plantilla, intercambio JSON e importación/exportación de archivos.
 */
export function TopBar({ pushToast }: TopBarProps) {
  const auth = useContext(AuthContext)
  const showSession = auth?.status === 'authenticated' && auth.user !== null
  const title = useDiagramStore((state) => state.document.meta.title)
  const direction = useDiagramStore((state) => state.document.meta.direction)
  const themeId = useDiagramStore((state) => state.document.meta.theme)
  const theme = THEMES[themeId as keyof typeof THEMES] ?? THEMES['corporate-blue']
  const canUndo = useDiagramStore((state) => state.past.length > 0)
  const canRedo = useDiagramStore((state) => state.future.length > 0)
  const setTitle = useDiagramStore((state) => state.setTitle)
  const setDirection = useDiagramStore((state) => state.setDirection)
  const setTheme = useDiagramStore((state) => state.setTheme)
  const loadTemplate = useDiagramStore((state) => state.loadTemplate)
  const importJson = useDiagramStore((state) => state.importJson)
  const undo = useDiagramStore((state) => state.undo)
  const redo = useDiagramStore((state) => state.redo)

  const [titleState, setTitleState] = useState({ source: title, draft: title })
  const [pendingExport, setPendingExport] = useState<ExportFormat | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Si el título cambia por fuera (demo, importar, deshacer, tema), el borrador
  // se restablece durante el render sin efectos adicionales.
  if (titleState.source !== title) {
    setTitleState({ source: title, draft: title })
  }
  const titleDraft = titleState.source === title ? titleState.draft : title

  const isExporting = pendingExport !== null

  function commitTitle() {
    const next = titleDraft.trim()
    if (next.length === 0) {
      setTitleState({ source: title, draft: title })
      return
    }
    if (next !== title) {
      setTitleState({ source: next, draft: next })
      setTitle(next)
      return
    }
    if (next !== titleDraft) {
      setTitleState({ source: title, draft: next })
    }
  }

  function handleTitleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.blur()
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setTitleState({ source: title, draft: title })
      event.currentTarget.blur()
    }
  }

  function handleLoadDemo() {
    loadTemplate()
    pushToast(
      'success',
      'Plantilla de demostración cargada',
      'El flujo de referencia está listo para editar.',
    )
  }

  function handleImportClick() {
    fileInputRef.current?.click()
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    if (file.size > MAX_IMPORT_BYTES) {
      pushToast(
        'error',
        'El archivo es demasiado grande',
        'El límite para importar un proyecto o diagrama JSON es de 5 MB.',
      )
      return
    }
    try {
      const text = await file.text()
      const result = importJson(text)
      if (result.ok) {
        let importedKind: 'projects' | 'workspace' | 'diagram' = 'diagram'
        try {
          const parsed: unknown = JSON.parse(text)
          if (isProjectsSnapshotPayload(parsed)) {
            importedKind = 'projects'
          } else if (isWorkspaceSnapshotPayload(parsed)) {
            importedKind = 'workspace'
          }
        } catch {
          importedKind = 'diagram'
        }
        const state = useDiagramStore.getState()
        if (importedKind === 'projects') {
          const projectCount = state.projects.length
          const diagramCount = state.projects.reduce(
            (total, project) => total + project.diagrams.length,
            0,
          )
          pushToast(
            'success',
            'Proyectos importados',
            `Se cargaron ${projectCount} ${
              projectCount === 1 ? 'proyecto' : 'proyectos'
            } con ${diagramCount} ${
              diagramCount === 1 ? 'diagrama' : 'diagramas'
            } desde ${file.name}.`,
          )
        } else if (importedKind === 'workspace') {
          const count = state.diagrams.length
          pushToast(
            'success',
            'Proyecto importado',
            `Se cargaron ${count} ${
              count === 1 ? 'diagrama' : 'diagramas'
            } y sus enlaces de subproceso en el proyecto activo desde ${file.name}.`,
          )
        } else {
          const count = state.document.nodes.length
          pushToast(
            'success',
            'Diagrama importado',
            `Se cargaron ${count} ${
              count === 1 ? 'paso' : 'pasos'
            } en el diagrama activo desde ${file.name}.`,
          )
        }
        return
      }
      const visible = result.errors.slice(0, 3).join(' · ')
      const extra =
        result.errors.length > 3 ? ` (+${result.errors.length - 3} más)` : ''
      pushToast(
        'error',
        'No se pudo importar el JSON',
        `${visible}${extra}`,
      )
    } catch {
      pushToast(
        'error',
        'No se pudo leer el archivo',
        'Revisa que sea un archivo JSON de texto accesible.',
      )
    }
  }

  function handleExportJson() {
    try {
      const state = useDiagramStore.getState()
      const filename = `${slugifyFilename(state.document.meta.title)}.json`
      downloadText(filename, state.exportJson(true))
      pushToast('success', 'JSON exportado', `Archivo descargado: ${filename}`)
    } catch (error) {
      pushToast(
        'error',
        'No se pudo exportar el JSON',
        error instanceof Error
          ? error.message
          : 'Ocurrió un error inesperado al preparar la descarga.',
      )
    }
  }

  function handleExportWorkspaceJson() {
    try {
      const state = useDiagramStore.getState()
      const filename = `${slugifyFilename(state.document.meta.title)}-proyecto.json`
      downloadText(filename, state.exportWorkspaceJson(true))
      const count = state.diagrams.length
      pushToast(
        'success',
        'Proyecto exportado',
        `Archivo descargado: ${filename} (${count} ${
          count === 1 ? 'diagrama' : 'diagramas'
        } del proyecto activo).`,
      )
    } catch (error) {
      pushToast(
        'error',
        'No se pudo exportar el proyecto',
        error instanceof Error
          ? error.message
          : 'Ocurrió un error inesperado al preparar la descarga.',
      )
    }
  }

  async function handleExport(format: ExportFormat) {
    if (pendingExport) {
      return
    }
    setPendingExport(format)
    const document = useDiagramStore.getState().document
    try {
      const result = await requestExport(format, document)
      if (result.ok) {
        downloadBlob(result.filename, result.blob)
        pushToast(
          'success',
          `Exportación a ${EXPORT_LABELS[format]} lista`,
          `Archivo descargado: ${result.filename}`,
        )
      } else {
        pushToast(
          'error',
          `No se pudo exportar a ${EXPORT_LABELS[format]}`,
          result.error,
        )
      }
    } finally {
      setPendingExport(null)
    }
  }

  return (
    <header className="topbar" aria-label="Barra de herramientas del diagrama">
      <div className="topbar__brand">
        <span className="topbar__mark" aria-hidden="true">
          <i className="bi bi-diagram-3"></i>
        </span>
        <div className="topbar__title-wrap">
          <span className="topbar__eyebrow" aria-hidden="true">
            Diagramalo · Constructor de flujos
          </span>
          <input
            id="diagram-title"
            type="text"
            className="topbar__title"
            value={titleDraft}
            aria-label="Título del diagrama"
            title="Editar título del diagrama"
            placeholder="Título del diagrama"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              setTitleState({ source: title, draft: event.target.value })
            }
            onBlur={commitTitle}
            onKeyDown={handleTitleKeyDown}
          />
        </div>
      </div>

      <div className="topbar__controls">
        <div className="tb-segment" role="group" aria-label="Orientación del diagrama">
          <button
            type="button"
            className={`tb-segment__btn${direction === 'TB' ? ' is-active' : ''}`}
            aria-pressed={direction === 'TB'}
            aria-label="Vertical (TB)"
            title="Flujo vertical (TB)"
            onClick={() => setDirection('TB')}
          >
            <i className="bi bi-arrow-down-up" aria-hidden="true"></i>
            <span>Vertical</span>
            <span className="tb-segment__code">TB</span>
          </button>
          <button
            type="button"
            className={`tb-segment__btn${direction === 'LR' ? ' is-active' : ''}`}
            aria-pressed={direction === 'LR'}
            aria-label="Horizontal (LR)"
            title="Flujo horizontal (LR)"
            onClick={() => setDirection('LR')}
          >
            <i className="bi bi-arrow-left-right" aria-hidden="true"></i>
            <span>Horizontal</span>
            <span className="tb-segment__code">LR</span>
          </button>
        </div>

        <label className="tb-field tb-field--theme">
          <span className="visually-hidden">Tema del diagrama</span>
          <span className="tb-field__swatch" aria-hidden="true">
            <span
              style={{
                backgroundColor: theme.accent.fill,
                borderColor: theme.accent.stroke,
              }}
            ></span>
            <span
              style={{
                backgroundColor: theme.node.fill,
                borderColor: theme.node.stroke,
              }}
            ></span>
          </span>
          <select
            id="diagram-theme"
            className="form-select tb-select"
            aria-label="Tema del diagrama"
            title={`Tema: ${theme.id}`}
            value={theme.id}
            onChange={(event) => setTheme(event.target.value)}
          >
            {THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {THEMES[id].name}
              </option>
            ))}
          </select>
        </label>

        <div className="topbar__history" role="group" aria-label="Historial de cambios">
          <button
            type="button"
            className="tb-icon-btn"
            disabled={!canUndo}
            aria-label="Deshacer"
            title="Deshacer (Ctrl+Z)"
            onClick={() => undo()}
          >
            <i className="bi bi-arrow-counterclockwise" aria-hidden="true"></i>
          </button>
          <button
            type="button"
            className="tb-icon-btn"
            disabled={!canRedo}
            aria-label="Rehacer"
            title="Rehacer (Ctrl+Y)"
            onClick={() => redo()}
          >
            <i className="bi bi-arrow-clockwise" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      {showSession && (
        <div className="topbar__session" role="group" aria-label="Navegación y cuenta">
          <Link
            to="/app"
            className="tb-icon-btn topbar__home"
            aria-label="Volver a mis proyectos"
            title="Mis proyectos"
          >
            <i className="bi bi-grid-1x2" aria-hidden="true"></i>
          </Link>
          <ThemeSwitcher variant="compact" />
          <UserMenu />
        </div>
      )}

      <div className="topbar__actions" role="group" aria-label="Acciones del diagrama">
        <button
          type="button"
          className="btn tb-btn tb-btn--demo"
          title="Cargar el flujo de referencia de demostración"
          onClick={handleLoadDemo}
        >
          <i className="bi bi-stars" aria-hidden="true"></i>
          <span>Cargar demo</span>
        </button>
        <button
          type="button"
          className="btn tb-btn"
          title="Importar un diagrama desde un archivo JSON"
          onClick={handleImportClick}
        >
          <i className="bi bi-upload" aria-hidden="true"></i>
          <span>Importar JSON</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="visually-hidden"
          accept=".json,application/json"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="btn tb-btn"
          title="Descargar el diagrama activo como archivo JSON"
          onClick={handleExportJson}
        >
          <i className="bi bi-filetype-json" aria-hidden="true"></i>
          <span>Exportar JSON</span>
        </button>
        <button
          type="button"
          className="btn tb-btn tb-btn--project"
          aria-label="Exportar proyecto completo (JSON)"
          title="Descargar todos los diagramas del proyecto activo y sus enlaces de subproceso"
          onClick={handleExportWorkspaceJson}
        >
          <i className="bi bi-boxes" aria-hidden="true"></i>
          <span>Exportar proyecto</span>
        </button>
        <span className="topbar__divider" aria-hidden="true"></span>
        <button
          type="button"
          className="btn tb-btn tb-btn--export"
          disabled={isExporting}
          aria-busy={pendingExport === 'docx'}
          aria-label="Exportar Word (.docx)"
          title="Exportar a Microsoft Word (.docx)"
          onClick={() => void handleExport('docx')}
        >
          {pendingExport === 'docx' ? (
            <span className="spinner-border spinner-border-sm tb-spinner" aria-hidden="true"></span>
          ) : (
            <i className="bi bi-filetype-docx" aria-hidden="true"></i>
          )}
          <span>{pendingExport === 'docx' ? 'Generando…' : 'Word (.docx)'}</span>
        </button>
        <button
          type="button"
          className="btn tb-btn tb-btn--export"
          disabled={isExporting}
          aria-busy={pendingExport === 'dia'}
          aria-label="Exportar Dia (.dia)"
          title="Exportar a Dia Diagram Editor (.dia)"
          onClick={() => void handleExport('dia')}
        >
          {pendingExport === 'dia' ? (
            <span className="spinner-border spinner-border-sm tb-spinner" aria-hidden="true"></span>
          ) : (
            <i className="bi bi-file-earmark-code" aria-hidden="true"></i>
          )}
          <span>{pendingExport === 'dia' ? 'Generando…' : 'Dia (.dia)'}</span>
        </button>
      </div>
    </header>
  )
}
