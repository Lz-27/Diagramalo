import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import App from '../App.tsx'
import { useDiagramStore } from '../store/diagramStore.ts'

/**
 * Monta el editor de Diagramas de Flujo dentro de la zona protegida y
 * sincroniza el proyecto activo con el parámetro `/app/p/:projectId`.
 */
export function EditorPage() {
  const { projectId } = useParams<{ projectId?: string }>()
  const selectProject = useDiagramStore((state) => state.selectProject)

  useEffect(() => {
    if (projectId) {
      selectProject(projectId)
    }
  }, [projectId, selectProject])

  return <App />
}
