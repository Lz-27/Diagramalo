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

## Estructura actual (Fase 1)

```text
src/
├── domain/
│   ├── ir.ts                 # Contrato DiagramDocument + validación Zod
│   ├── shapeRegistry.ts      # Catálogo de las 28 figuras (espejo de Python)
│   ├── themes.ts             # Paletas de temas del diagrama
│   └── demoTemplate.ts       # Flujo vertical de referencia
├── components/
│   ├── Shapes/ShapeSvg.tsx   # Trazados SVG de las 28 figuras
│   └── Gallery/ShapeGallery.tsx  # Galería temporal de verificación
└── styles/app.css            # Ajustes sobre Bootstrap 5
```
