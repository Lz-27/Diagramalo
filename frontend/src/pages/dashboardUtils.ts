import type { WorkspaceProject } from '../domain/workspace.ts'

/** Número de diagramas del proyecto. */
export function projectDiagramCount(project: WorkspaceProject): number {
  return project.diagrams.length
}

/** Título del diagrama activo del proyecto (o el primero como respaldo). */
export function projectActiveTitle(project: WorkspaceProject): string {
  const active = project.diagrams.find(
    (entry) => entry.id === project.activeDiagramId,
  )
  return (active ?? project.diagrams[0])?.document.meta.title ?? 'Sin diagramas'
}

/** Fecha legible de una marca ISO del backend. */
export function formatAccountDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}
