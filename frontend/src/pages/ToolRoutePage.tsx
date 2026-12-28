import { Link, useParams } from 'react-router-dom'
import { AppLayout } from '../app/layouts/AppLayout.tsx'
import { EditorPage } from './EditorPage.tsx'
import { getToolByKind } from '../tools/toolRegistry.ts'
import {
  getToolStatusLabel,
  isToolUsable,
  type DiagramToolDefinition,
} from '../tools/types.ts'

function ComingSoonTool({ tool }: { tool: DiagramToolDefinition }) {
  return (
    <div className="app-page">
      <section className="notice-page" aria-labelledby="tool-soon-title">
        <span className="notice-page__icon" aria-hidden="true">
          <i className={`bi ${tool.icon}`}></i>
        </span>
        <span className="app-eyebrow">Herramienta en camino · {getToolStatusLabel(tool.status)}</span>
        <h1 className="notice-page__title" id="tool-soon-title">
          {tool.name} todavía no está disponible
        </h1>
        <p className="notice-page__text">
          {tool.tagline} {tool.description}
        </p>
        <p className="notice-page__text">
          Mientras tanto, puedes seguir trabajando con Diagramas de Flujo. Esta
          herramienta se activará automáticamente cuando llegue a su fase.
        </p>
        <div className="notice-page__actions">
          <Link to="/app/flujos" className="btn btn-primary app-primary-btn">
            <i className="bi bi-diagram-3" aria-hidden="true"></i>
            Abrir Diagramas de Flujo
          </Link>
          <Link to="/app" className="btn app-secondary-btn">
            Volver a mis proyectos
          </Link>
        </div>
      </section>
    </div>
  )
}

function UnknownTool() {
  return (
    <div className="app-page">
      <section className="notice-page" aria-labelledby="tool-missing-title">
        <span className="notice-page__icon" aria-hidden="true">
          <i className="bi bi-question-circle"></i>
        </span>
        <h1 className="notice-page__title" id="tool-missing-title">
          Herramienta no encontrada
        </h1>
        <p className="notice-page__text">
          La herramienta que buscas no existe en el catálogo de Diagramalo.
        </p>
        <div className="notice-page__actions">
          <Link to="/app" className="btn btn-primary app-primary-btn">
            Volver a mis proyectos
          </Link>
        </div>
      </section>
    </div>
  )
}

/**
 * Ruta `/app/:toolKind`: abre el editor si la herramienta está disponible o
 * muestra un aviso amable si aún está en el catálogo como próxima entrega.
 */
export function ToolRoutePage() {
  const { toolKind } = useParams<{ toolKind: string }>()
  const tool = toolKind ? getToolByKind(toolKind) : undefined

  if (!tool) {
    return (
      <AppLayout>
        <UnknownTool />
      </AppLayout>
    )
  }

  if (isToolUsable(tool)) {
    return <EditorPage />
  }

  return (
    <AppLayout>
      <ComingSoonTool tool={tool} />
    </AppLayout>
  )
}
