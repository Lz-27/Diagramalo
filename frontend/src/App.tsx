import { DiagramCanvas } from './components/Canvas/DiagramCanvas.tsx'
import { ToastStack } from './components/Feedback/ToastStack.tsx'
import { useToasts } from './components/Feedback/useToasts.ts'
import { Sidebar } from './components/Sidebar/Sidebar.tsx'
import { TopBar } from './components/Toolbar/TopBar.tsx'
import { WorkspaceBar } from './components/Workspace/WorkspaceBar.tsx'
import { useBuilderShortcuts } from './hooks/useBuilderShortcuts.ts'

function App() {
  const { toasts, pushToast, dismissToast } = useToasts()
  useBuilderShortcuts()

  return (
    <div className="builder-app">
      <TopBar pushToast={pushToast} />
      <WorkspaceBar pushToast={pushToast} />
      <main className="builder-workspace">
        <Sidebar />
        <DiagramCanvas />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </main>
    </div>
  )
}

export default App
