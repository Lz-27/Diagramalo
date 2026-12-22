# Diagramalo — Frontend

Interfaz web de **Diagramalo**, un constructor estructurado de diagramas de flujo que separa el estado del diagrama (IR `DiagramDocument`), el motor de auto-layout y el renderizado/exportación.

## Stack

- Vite 8 + React 19 + TypeScript
- Bootstrap 5 + Bootstrap Icons
- Zustand, Zod, ELK.js y `@xyflow/react`
- Pruebas con Vitest y lint con Oxlint

## Comandos

```powershell
pnpm install
pnpm run dev        # servidor de desarrollo en http://localhost:5173
pnpm run build      # typecheck + build de producción
pnpm run typecheck  # tsc --noEmit
pnpm run lint       # oxlint
pnpm run test       # vitest run
```

El proxy de desarrollo reenvía `/api` hacia el backend FastAPI en `http://localhost:8000`.

## Estructura actual (Fases 1–3)

```text
src/
├── domain/
│   ├── ir.ts                  # Contrato DiagramDocument + validación Zod
│   ├── shapeRegistry.ts       # Catálogo de las 28 figuras (espejo de Python)
│   ├── themes.ts              # Paletas de temas del diagrama
│   ├── demoTemplate.ts        # Flujo vertical de referencia
│   └── flowStructure.ts       # Espina secuencial, ramas Sí/No y aristas derivadas
├── layout/
│   ├── layoutEngine.ts        # Contrato LayoutEngine + geometría de rutas
│   └── elkLayout.ts           # Motor ELK.js enrutado ortogonal con puertos fijos
├── store/
│   └── diagramStore.ts        # Zustand: acciones, undo/redo, localStorage y layout
├── lib/
│   ├── download.ts            # Descarga de blobs y nombres de archivo seguros
│   └── exportClient.ts        # Cliente de /api/export/docx y /api/export/dia
├── hooks/
│   └── useBuilderShortcuts.ts # Atajos globales del constructor
├── components/
│   ├── Toolbar/TopBar.tsx     # Título, orientación, tema, demo, JSON y exportación
│   ├── Sidebar/Sidebar.tsx    # Secuencia editable, compositor y acciones por paso
│   ├── Sidebar/ShapePicker.tsx  # Selector de las 28 figuras agrupadas en 6 categorías
│   ├── Sidebar/DecisionBranches.tsx  # Destinos Sí/No de cada decisión
│   ├── Canvas/DiagramCanvas.tsx  # Lienzo React Flow con minimapa y fitView
│   ├── Feedback/ToastStack.tsx   # Notificaciones Bootstrap de éxito/error
│   └── Shapes/ShapeSvg.tsx    # Trazados SVG de las 28 figuras
└── styles/
    ├── app.css                # Tokens, base y estructura del constructor
    ├── toolbar.css            # Barra superior
    ├── sidebar.css            # Panel de pasos, rutas y selector de figuras
    ├── canvas.css             # Nodos, aristas y controles del lienzo
    └── toasts.css             # Notificaciones
```

### Constructor (Fase 3)

- **TopBar:** título editable (confirma con `Enter` o `blur`), orientación
  segmentada `Vertical (TB)` / `Horizontal (LR)`, selector de los 4 temas,
  deshacer/rehacer, *Cargar demo*, *Importar JSON*, *Exportar JSON* (cliente) y
  *Exportar Word (.docx)* / *Exportar Dia (.dia)* (vía backend).
- **Sidebar:** lista ordenada con etiqueta editable (`Enter` crea el siguiente
  paso, `Alt+↑/↓` reordena), botón de figura que abre `ShapePicker` en un clic,
  subir/bajar/duplicar/eliminar, ramas `Sí`/`No` solo en decisiones y compositor
  fijo abajo (`Enter` o `Tab` con texto añade al final y mantiene el foco).
- **Canvas:** nodos `FlowchartNode` y aristas ortogonales `FlowEdge` con
  etiquetas `Sí`/`No`, zoom/paneo, minimapa, grilla sutil y `fitView` al cambiar
  el layout. Un clic en un nodo enfoca su editor en el panel lateral.
- **Feedback y atajos:** `ToastStack` muestra éxito/error (incluye backend no
  disponible en las exportaciones binarias); `useBuilderShortcuts` aporta
  `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`/`Ctrl+Y`, `Ctrl/Cmd+D`, `Supr`/`Retroceso` y
  `Escape` fuera de campos editables.

### Estado y auto-layout

- `diagramStore.ts` expone acciones declarativas (`addStep`, `updateStepLabel`,
  `updateStepType`, `deleteStep`, `reorderSteps`, `setDecisionBranch`,
  `setDirection`, `setTheme`, `loadTemplate`, `importJson`, `undo`, `redo`) y
  persiste el documento en `localStorage` (`diagramalo.diagram.v1`).
- Cada cambio estructural dispara el layout ELK.js (TB → `DOWN`, LR → `RIGHT`),
  actualiza las coordenadas de los nodos del IR y registra `layout.durationMs`.
- `createDiagramStore(options)` permite inyectar otro `LayoutEngine`, almacenamiento
  o desactivar el auto-layout (usado por las pruebas).
