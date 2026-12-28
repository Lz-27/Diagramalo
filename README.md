<div align="center">

<!-- Banner principal -->
<img
  src="https://capsule-render.vercel.app/api?type=waving&color=0:4338ca,50:2563eb,100:0c5c8a&height=210&section=header&text=Diagramalo&fontSize=64&fontColor=ffffff&fontAlignY=38&desc=Constructor%20estructurado%20de%20diagramas%20de%20flujo&descSize=20&descAlignY=60&descColor=e2e8f0"
  alt="Diagramalo — Constructor estructurado de diagramas de flujo"
  width="100%"
/>

<!-- Subtítulo animado -->
<img
  src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&duration=3200&pause=1200&color=7C83FD&center=true&vCenter=true&width=720&lines=28+figuras+est%C3%A1ndar+ISO+%2F+OOXML+en+un+solo+clic;Auto-layout+ortogonal+con+ELK.js+(TB+%2F+LR);Exporta+nativo+y+editable+a+Word+(.docx)+y+Dia+(.dia)"
  alt="28 figuras estándar ISO/OOXML, auto-layout ortogonal con ELK.js y exportación nativa a Word y Dia"
/>

<br/>

<!-- Etiquetas principales de tecnologías -->
<p>
  <img src="https://img.shields.io/badge/React-19.3.1-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19.3.1" />
  <img src="https://img.shields.io/badge/TypeScript-7.1.2-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 7.1.2" />
  <img src="https://img.shields.io/badge/Vite-8.4.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8.4.3" />
  <img src="https://img.shields.io/badge/ELK.js-0.12.2-1D4ED8?style=for-the-badge" alt="ELK.js 0.12.2" />
  <img src="https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white" alt="Bootstrap 5.3" />
</p>

<p>
  <img src="https://img.shields.io/badge/Python-3.11%2B%20%7C%203.14-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.11+ / 3.14" />
  <img src="https://img.shields.io/badge/FastAPI-0.168-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI 0.168" />
  <img src="https://img.shields.io/badge/Pydantic-v2-E92063?style=for-the-badge&logo=pydantic&logoColor=white" alt="Pydantic v2" />
  <img src="https://img.shields.io/badge/python--docx-1.2-2B579A?style=for-the-badge" alt="python-docx 1.2" />
  <img src="https://img.shields.io/badge/lxml-6.2-D97706?style=for-the-badge" alt="lxml 6.2" />
</p>

<p>
  <img src="https://img.shields.io/badge/React%20Flow-13.1-FF0072?style=for-the-badge" alt="React Flow 13.1" />
  <img src="https://img.shields.io/badge/Zustand-5.1-453F39?style=for-the-badge" alt="Zustand 5.1" />
  <img src="https://img.shields.io/badge/Zod-4.6-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod 4.6" />
  <img src="https://img.shields.io/badge/pnpm-Ready-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm" />
</p>

<!-- Accesos rápidos -->
<p>
  <a href="#catalogo-28-figuras">
    <img src="https://img.shields.io/badge/Cat%C3%A1logo-28%20figuras%20ISO-2563EB?style=flat-square" alt="Catálogo de 28 figuras ISO" />
  </a>
  <a href="#arquitectura">
    <img src="https://img.shields.io/badge/Arquitectura-IR%20%2B%20Strategy-7C3AED?style=flat-square" alt="Arquitectura IR + Strategy" />
  </a>
  <a href="#api-rest">
    <img src="https://img.shields.io/badge/API%20Docs-Swagger%20%2Fdocs-059669?style=flat-square" alt="API Docs Swagger" />
  </a>
  <a href="#pruebas-y-calidad">
    <img src="https://img.shields.io/badge/Pruebas-Vitest%20%2B%20Pytest-F59E0B?style=flat-square" alt="Pruebas Vitest y Pytest" />
  </a>
  <a href="PLAN_DE_DESARROLLO.md">
    <img src="https://img.shields.io/badge/Roadmap-Plan%20de%20desarrollo-0EA5E9?style=flat-square" alt="Plan de desarrollo" />
  </a>
</p>

</div>

---

## ¿Qué es Diagramalo?

**Diagramalo** es una aplicación web *full-stack* de diagramación rápida de procesos (*Text-to-Flowchart Structured Builder*). En lugar de dibujar cajas a mano y alinear flechas en un lienzo vacío, defines tus pasos en un **panel lateral estructurado**, eliges una de las **28 figuras estándar ISO / Microsoft Office** con un solo clic y el sistema **organiza, conecta y enruta automáticamente** todo el diagrama en tiempo real.

<img width="1892" height="932" alt="image" src="https://github.com/user-attachments/assets/81ba2069-b8c9-4454-8fdb-ee036223f438" />

Cuando el flujo está listo, puedes exportarlo como un archivo **nativo y 100% editable** (no una imagen estática) para:

- **Microsoft Word (`.docx`)** — formas DrawingML / OOXML nativas con texto editable y conectores anclados.
- **Dia Diagram Editor (`.dia`)** — XML estándar comprimido con `gzip` y `<dia:connections>` activas.
- **JSON (`.json`)** — representación intermedia (`DiagramDocument`) lista para versionar, compartir o volver a importar.

### Flujo de trabajo en 4 pasos

1. **Escribe** el texto de cada paso desde el panel lateral (o el compositor inferior con `Enter` / `Tab`).
2. **Selecciona** la figura estándar con un clic desde el catálogo visual de 6 categorías.
3. **Configura** las ramas `Sí` / `No` en los nodos de **Decisión**, incluyendo bucles de retorno a pasos anteriores.
4. **Exporta** directamente a `.docx`, `.dia` o `.json` respetando el diseño, orientación (`TB` / `LR`) y tema elegidos.

---

## Características principales

### Frontend — Constructor interactivo (`frontend/`)

- **Edición estructurada sin fricción:** lista ordenada de pasos con edición directa de texto, reordenamiento (`↑`/`↓` o `Alt+↑/↓`), duplicado y eliminación rápida.
- **Compositor persistente:** añade nuevos pasos al final manteniendo el foco para construir diagramas completos usando solo teclado.
- **Selector visual de 28 figuras (`ShapePicker`):** iconos SVG reales agrupados en 6 categorías (*Básicas*, *Procesos*, *Datos*, *Documentos*, *E/S y Manual*, *Conectores y Lógica*) seleccionables en un clic.
- **Bifurcaciones `Sí` / `No` y bucles:** controles contextuales exclusivos en figuras `decision` para elegir el destino de cada rama, incluyendo retornos hacia pasos previos.
- **Lienzo reactivo (`@xyflow/react`):** nodos SVG vectoriales personalizados, aristas ortogonales con etiquetas `Sí`/`No`, zoom, paneo, minimapa, grilla sutil y autoencuadre (`fitView`). Hacer clic en un nodo enfoca automáticamente su editor en el panel lateral.
- **Barra superior (`TopBar`):** título editable, orientación segmentada `Vertical (TB)` / `Horizontal (LR)`, selector de 4 temas, *Deshacer/Rehacer*, *Cargar demo*, *Importar JSON* (hasta 5 MB), *Exportar JSON*, *Word (.docx)* y *Dia (.dia)*.
- **Persistencia local e historial:** autoguardado en `localStorage` bajo la clave `diagramalo.diagram.v1` e historial *Undo/Redo* de hasta **50 estados**.
- **Retroalimentación inmediata:** notificaciones Bootstrap (`ToastStack`) con estados de carga durante exportaciones y mensajes claros si el backend no está disponible.

### Motor de auto-layout (`ELK.js`)

- **Algoritmo jerárquico `layered`:** orienta automáticamente en `DOWN` (`TB`) o `RIGHT` (`LR`) con enrutamiento **ortogonal** y puertos fijos (`NORTH`, `SOUTH`, `EAST`, `WEST`).
- **Estrategia `MODEL_ORDER`:** preserva el orden lógico de los pasos al romper ciclos, garantizando que los retornos `No` se dibujen como bucles laterales y no inviertan el flujo principal.
- **Arquitectura desacoplada:** la interfaz `LayoutEngine` (`layoutEngine.ts`) permite intercambiar el motor sin acoplar el store ni la interfaz.

### Backend y exportadores (`backend/`)

- **API REST con FastAPI + Pydantic v2:** validación estricta del contrato `DiagramDocument` (tipos permitidos, IDs únicos, referencias de aristas válidas, dimensiones positivas y valores finitos) y endpoint `POST /api/validate` que devuelve `200` con diagnóstico estructurado (`valid`, `errors`) incluso cuando el IR tiene errores de validación (un JSON mal formado sigue respondiendo `422`).
- **Strategy Pattern para exportación:** `DiagramExporter` (interfaz `base.py`), `factory.py` y `export_service.py` desacoplan la validación, la generación del binario y las cabeceras HTTP para añadir nuevos formatos sin modificar el resto del sistema.
- **Exportador Word (`DocxExporter`):** genera documentos `.docx` en memoria usando `python-docx` + `lxml` con un grupo DrawingML (`<wpg:wgp>`), presets `flowChart*`, colores/borde/texto editables, conectores anclados (`stCxn`/`endCxn`; `bentConnector3` o `straightConnector1` si los puertos están alineados), etiquetas de rama y ajuste uniforme a página A4 con márgenes de 1.5 cm: orientación vertical por defecto y horizontal solo para diagramas `LR` más anchos que altos, sin ampliar por encima de 96 DPI.
- **Exportador Dia (`DiaExporter`):** genera archivos `.dia` en XML comprimido con `gzip`, página `#A4#` con orientación dinámica (`is_portrait` solo para `TB`), objetos `Flowchart - *`, conectores `Standard - ZigZagLine` con `<dia:connections>` enlazadas mediante índices de conexión específicos por figura y etiquetas `Standard - Text`; las medidas se convierten a centímetros a 96 DPI.
- **Servicio de exportación y nombres de archivo seguros:** `export_service.py` centraliza la validación y la exportación; la cabecera `Content-Disposition` incluye respaldo ASCII y codificación `filename*=UTF-8''` para títulos con tildes, espacios o caracteres especiales.

---

<a id="arquitectura"></a>

## Arquitectura del sistema

Diagramalo mantiene una **Fuente Única de Verdad (IR: `DiagramDocument`)** compartida entre el frontend y el backend, garantizando fidelidad visual entre lo que ves en pantalla y el archivo exportado.

```mermaid
flowchart LR
    subgraph Frontend["Frontend (React 19 + TypeScript + Bootstrap 5)"]
        UI["Panel Lateral + TopBar<br/>(Editor y ShapePicker 28 figuras)"]
        Store["Zustand Store<br/>(IR + Undo/Redo + localStorage)"]
        Layout["Motor Auto-Layout<br/>(ELK.js ortogonal N-S-E-W)"]
        Canvas["Lienzo Central<br/>(@xyflow/react + SVG)"]
    end

    subgraph Backend["Backend (Python + FastAPI + Pydantic v2)"]
        API["REST API<br/>GET /api/health<br/>POST /api/validate<br/>POST /api/export/{format}"]
        Registry["Shape Registry<br/>(shape_registry.py)"]
        Service["Export Service<br/>(validación + nombres seguros)"]
        Factory["Exporter Factory<br/>(Strategy Pattern)"]
        Docx["DocxExporter<br/>(python-docx + lxml + DrawingML)"]
        Dia["DiaExporter<br/>(lxml + gzip + Dia XML)"]
    end

    UI -->|"Acciones declarativas"| Store
    Store -->|"Grafo lógico"| Layout
    Layout -->|"Coordenadas x, y + rutas"| Canvas
    Store -->|"JSON IR (POST)"| API
    API -->|"Valida IR"| Registry
    API --> Service
    Service --> Factory
    Factory --> Docx
    Factory --> Dia
    Docx --> Registry
    Dia --> Registry
    Docx -->|".docx editable"| Frontend
    Dia -->|".dia editable"| Frontend
```

### Principios clave

- **Single Source of Truth:** el lienzo interactivo, el guardado JSON y ambos exportadores consumen exactamente el mismo esquema `DiagramDocument`.
- **Paridad 1:1 del catálogo:** `frontend/src/domain/shapeRegistry.ts` y `backend/app/domain/shape_registry.py` comparten los mismos **28 identificadores (`type`)** y presets OOXML en el mismo orden. Un test automatizado en `pytest` verifica esta paridad en cada ejecución.
- **Extensibilidad (`Strategy Pattern`):** agregar un formato nuevo (p. ej. `.svg`, `.drawio` o `.pdf`) solo requiere implementar `DiagramExporter` y registrarlo en `backend/app/exporters/factory.py`.
- **Determinismo del layout:** el frontend calcula y almacena `x`, `y`, `width` y `height` (en píxeles lógicos a 96 DPI) antes de exportar; el backend reescala proporcionalmente esos valores mediante `units.py` a EMU (`.docx`) o centímetros (`.dia`).

---

## Flujo de referencia (plantilla demo)

Al iniciar sin estado guardado en `localStorage` —o al pulsar **Cargar demo** en la barra superior— se carga el siguiente flujo vertical:

| Orden | ID | Figura (`type`) | Etiqueta | Salida |
|---:|---|---|---|---|
| 0 | `node_1` | `terminator` | `Inicio` | `bottom` → `node_2` |
| 1 | `node_2` | `process` | `Ingresar datos / Ejecutar proceso` | `bottom` → `node_3` |
| 2 | `node_3` | `decision` | `¿Condición cumplida?` | **`Sí`** (`bottom`) → `node_4` · **`No`** (`right`, bucle) → `node_2` |
| 3 | `node_4` | `display` | `Mostrar resultado` | `bottom` → `node_5` |
| 4 | `node_5` | `terminator` | `Fin` | — |

---

<a id="catalogo-28-figuras"></a>

## Catálogo de las 28 figuras estándar

Todas las figuras están definidas con paridad exacta entre TypeScript y Python, agrupadas en **6 categorías**: *Básicas*, *Procesos*, *Datos*, *Documentos*, *E/S y Manual* y *Conectores y Lógica*.

<details>
<summary><strong>Ver catálogo completo (28 figuras: IR, nombre, categoría, OOXML y Dia)</strong></summary>

<br/>

| # | `type` (IR) | Nombre en español | Categoría | Dim. por defecto | Preset OOXML (`prstGeom`) | Tipo en Dia |
|---:|---|---|---|---:|---|---|
| 1 | `process` | Proceso | Básicas | 180×64 | `flowChartProcess` | `Flowchart - Box` |
| 2 | `alternate_process` | Proceso alternativo | Básicas | 180×64 | `flowChartAlternateProcess` | `Flowchart - Box` |
| 3 | `decision` | Decisión | Básicas | 180×96 | `flowChartDecision` | `Flowchart - Diamond` |
| 4 | `data` | Datos E/S | Básicas | 180×64 | `flowChartInputOutput` | `Flowchart - Parallelogram` |
| 5 | `predefined_process` | Proceso predefinido | Procesos | 180×64 | `flowChartPredefinedProcess` | `Flowchart - Predefined Process` |
| 6 | `internal_storage` | Almacenamiento interno | Datos | 180×64 | `flowChartInternalStorage` | `Flowchart - Internal Storage` |
| 7 | `document` | Documento | Documentos | 180×72 | `flowChartDocument` | `Flowchart - Document` |
| 8 | `multidocument` | Multidocumento | Documentos | 180×80 | `flowChartMultidocument` | `Flowchart - Document` |
| 9 | `terminator` | Terminador / Inicio-Fin | Básicas | 160×56 | `flowChartTerminator` | `Flowchart - Terminal` |
| 10 | `preparation` | Preparación | Procesos | 180×72 | `flowChartPreparation` | `Flowchart - Preparation` |
| 11 | `manual_input` | Entrada manual | E/S y Manual | 180×64 | `flowChartManualInput` | `Flowchart - Manual Input` |
| 12 | `manual_operation` | Operación manual | E/S y Manual | 180×64 | `flowChartManualOperation` | `Flowchart - Manual Operation` |
| 13 | `connector` | Conector | Conectores y Lógica | 96×96 | `flowChartConnector` | `Flowchart - Ellipse` |
| 14 | `offpage_connector` | Conector fuera de página | Conectores y Lógica | 140×96 | `flowChartOffpageConnector` | `Flowchart - Off Page Connector` |
| 15 | `card` | Tarjeta | Datos | 180×64 | `flowChartPunchedCard` | `Flowchart - Punched Card` |
| 16 | `punched_tape` | Cinta perforada | Datos | 180×64 | `flowChartPunchedTape` | `Flowchart - Punched Tape` |
| 17 | `summing_junction` | Unión de suma | Conectores y Lógica | 96×96 | `flowChartSummingJunction` | `Flowchart - Summing Junction` |
| 18 | `or` | O lógico | Conectores y Lógica | 96×96 | `flowChartOr` | `Flowchart - Or` |
| 19 | `collate` | Intercalar | Conectores y Lógica | 120×80 | `flowChartCollate` | `Flowchart - Collate` |
| 20 | `sort` | Ordenar | Conectores y Lógica | 140×88 | `flowChartSort` | `Flowchart - Sort` |
| 21 | `extract` | Extraer | Conectores y Lógica | 140×80 | `flowChartExtract` | `Flowchart - Extract` |
| 22 | `merge` | Combinar | Conectores y Lógica | 140×80 | `flowChartMerge` | `Flowchart - Merge` |
| 23 | `stored_data` | Datos almacenados | Datos | 180×72 | `flowChartOnlineStorage` | `Flowchart - Data Source` |
| 24 | `delay` | Retraso | Procesos | 160×64 | `flowChartDelay` | `Flowchart - Delay` |
| 25 | `sequential_access` | Acceso secuencial | Datos | 120×88 | `flowChartMagneticTape` | `Flowchart - Magnetic Tape` |
| 26 | `magnetic_disk` | Disco magnético | Datos | 128×88 | `flowChartMagneticDisk` | `Flowchart - Magnetic Disk` |
| 27 | `direct_access` | Acceso directo | Datos | 160×72 | `flowChartMagneticDrum` | `Flowchart - Magnetic Drum` |
| 28 | `display` | Pantalla | E/S y Manual | 180×72 | `flowChartDisplay` | `Flowchart - Display` |

</details>

---

## Temas visuales y atajos de teclado

### Paletas incluidas

Las figuras de énfasis (`terminator`, `connector`, `offpage_connector`) usan el estilo `accent`; el resto utiliza el estilo `node`.

| ID | Nombre | Nodos (`fill` / `stroke` / `textColor`) | Acento (`fill` / `stroke` / `textColor`) |
|---|---|---|---|
| `corporate-blue` | Corporativo azul | `#DCE6F2` / `#2F5597` / `#1F2A44` | `#4472C4` / `#2F5597` / `#FFFFFF` |
| `clean-slate` | Pizarra limpia | `#F1F5F9` / `#475569` / `#0F172A` | `#334155` / `#1E293B` / `#FFFFFF` |
| `minimal-gray` | Gris minimalista | `#FFFFFF` / `#4B5563` / `#111827` | `#E5E7EB` / `#374151` / `#111827` |
| `emerald-ops` | Esmeralda operativo | `#ECFDF5` / `#047857` / `#064E3B` | `#059669` / `#065F46` / `#FFFFFF` |

### Atajos de teclado

| Atajo | Contexto | Acción |
|---|---|---|
| `Ctrl/Cmd + Z` | Global (fuera de inputs) | Deshacer último cambio |
| `Ctrl/Cmd + Shift + Z` o `Ctrl/Cmd + Y` | Global (fuera de inputs) | Rehacer cambio |
| `Ctrl/Cmd + D` | Global (paso seleccionado) | Duplicar paso seleccionado |
| `Supr` / `Retroceso` | Global (paso seleccionado) | Eliminar paso seleccionado |
| `Escape` | Global / Título | Deseleccionar nodo / cancelar edición del título |
| `Enter` | Etiqueta de paso / Título | Crear paso siguiente / confirmar título |
| `Enter` / `Tab` (con texto) | Compositor inferior | Añadir paso al final manteniendo el foco |
| `Alt + ↑` / `Alt + ↓` | Etiqueta de paso | Reordenar paso hacia arriba o abajo |

---

## Estructura del repositorio

```text
Diagramalo/
├── dev.bat                          # Lanzador de un clic en Windows (backend + frontend)
├── PLAN_DE_DESARROLLO.md            # Hoja de ruta técnica detallada por fases
├── README.md                        # Documentación principal del proyecto
├── backend/
│   ├── pyproject.toml               # Metadatos, dependencias y config de pytest
│   ├── requirements.txt             # Dependencias instalables vía pip
│   ├── app/
│   │   ├── main.py                  # Instancia FastAPI, CORS y registro de rutas
│   │   ├── api/
│   │   │   └── routes.py            # GET /api/health, POST /api/validate y /api/export/{format_name}
│   │   ├── domain/
│   │   │   ├── ir_models.py         # Modelos Pydantic v2 (espejo de ir.ts)
│   │   │   └── shape_registry.py    # Catálogo maestro de 28 figuras (OOXML + Dia)
│   │   ├── services/
│   │   │   └── export_service.py    # Validación, nombres seguros y orquestación de exportación
│   │   └── exporters/
│   │       ├── base.py              # Interfaz abstracta DiagramExporter
│   │       ├── factory.py           # Registro y selector de exportadores
│   │       ├── units.py             # Conversión px/EMU/cm y ajuste uniforme a página
│   │       ├── docx_exporter.py     # Generador .docx (DrawingML / OOXML nativo)
│   │       └── dia_exporter.py      # Generador .dia (XML Dia + gzip)
│   └── tests/
│       ├── test_health.py           # Pruebas de /api/health y CORS
│       ├── test_ir_validation.py    # Validación Pydantic del contrato IR
│       ├── test_shape_registry.py   # Integridad del catálogo y paridad TS ↔ Python
│       ├── test_units.py            # Conversión de unidades y ajuste a página
│       ├── test_export_service.py   # Validación estructurada, nombres y artefactos
│       ├── test_docx_exporter.py    # Exportación Word (DrawingML, conectores y ajuste A4)
│       ├── test_dia_exporter.py     # Exportación Dia (gzip, rutas y conexiones)
│       └── test_export_api.py       # Endpoints /api/validate y /api/export/{format_name}
└── frontend/
    ├── package.json                 # Scripts y dependencias (gestionado con pnpm)
    ├── tsconfig.json                # Configuración de TypeScript
    ├── vite.config.ts               # Vite + proxy /api → http://localhost:8000
    ├── README.md                    # Notas específicas del frontend
    └── src/
        ├── App.tsx                  # Composición principal (TopBar, Sidebar, Canvas, Toasts)
        ├── domain/                  # ir.ts, shapeRegistry.ts, themes.ts, demoTemplate.ts, flowStructure.ts
        ├── layout/                  # layoutEngine.ts y elkLayout.ts
        ├── store/                   # diagramStore.ts (Zustand + undo/redo + localStorage)
        ├── lib/                     # download.ts y exportClient.ts
        ├── hooks/                   # useBuilderShortcuts.ts
        ├── components/
        │   ├── Toolbar/             # TopBar.tsx
        │   ├── Sidebar/             # Sidebar.tsx, ShapePicker.tsx, DecisionBranches.tsx
        │   ├── Canvas/              # DiagramCanvas.tsx, FlowchartNode.tsx, FlowEdge.tsx, edgePath.ts
        │   ├── Feedback/            # ToastStack.tsx, useToasts.ts
        │   └── Shapes/              # ShapeSvg.tsx y ShapeSvg.css
        └── styles/                  # app.css, toolbar.css, sidebar.css, canvas.css, toasts.css
```

---

<a id="api-rest"></a>

## API REST (Backend)

El backend expone documentación interactiva automática en **`http://localhost:8000/docs`** (Swagger UI) y **`http://localhost:8000/redoc`**.

| Método | Ruta | Descripción | Respuesta |
|---|---|---|---|
| `GET` | `/api/health` | Verifica disponibilidad, servicio y versión | `200 OK` — JSON `{ status, service, version }` |
| `POST` | `/api/validate` | Valida un `DiagramDocument` y devuelve un diagnóstico estructurado | `200 OK` — JSON `{ valid, errors }` (cada error: `{ field, message, type, index }`) · `422` JSON mal formado |
| `POST` | `/api/export/{format_name}` | Exporta un `DiagramDocument` a `docx` o `dia` | `200 OK` — binario con `Content-Disposition: attachment` · `404` formato no soportado · `422` IR inválido |

### Contrato IR (`DiagramDocument`)

```json
{
  "meta": {
    "title": "Flujo de referencia",
    "direction": "TB",
    "theme": "corporate-blue",
    "version": "1.0"
  },
  "nodes": [
    {
      "id": "node_1",
      "order": 0,
      "type": "terminator",
      "label": "Inicio",
      "x": 210,
      "y": 40,
      "width": 160,
      "height": 56,
      "style": {
        "fill": "#4472C4",
        "stroke": "#2F5597",
        "textColor": "#FFFFFF"
      }
    },
    {
      "id": "node_2",
      "order": 1,
      "type": "process",
      "label": "Ejecutar proceso",
      "x": 200,
      "y": 144,
      "width": 180,
      "height": 64
    }
  ],
  "edges": [
    {
      "id": "edge_1_2",
      "source": "node_1",
      "target": "node_2",
      "sourceHandle": "bottom",
      "targetHandle": "top",
      "label": "",
      "type": "orthogonal"
    }
  ]
}
```

**Reglas de validación (Zod en frontend y Pydantic v2 en backend):**

- `meta.direction`: `"TB" | "LR"` (por defecto `"TB"`).
- `nodes[].type`: una de las **28 claves** del catálogo maestro.
- `nodes[].id` y `edges[].id`: únicos dentro del documento; `order >= 0`.
- `nodes[].width` y `nodes[].height`: números positivos y finitos (píxeles lógicos a 96 DPI).
- `edges[].source` y `edges[].target`: deben referenciar nodos existentes en `nodes`.
- `edges[].sourceHandle` / `targetHandle`: `"top" | "right" | "bottom" | "left"`.
- `edges[].type`: `"orthogonal" | "straight" | "smoothstep"`.

### Ejemplo rápido de prueba (PowerShell)

```powershell
# Comprobar salud del servicio
Invoke-RestMethod http://localhost:8000/api/health

# Validar un DiagramDocument guardado como diagrama.json (200 con { valid, errors })
$body = Get-Content .\diagrama.json -Raw
Invoke-RestMethod -Method Post http://localhost:8000/api/validate `
  -ContentType 'application/json; charset=utf-8' `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body))

# Exportar a Word (.dia usa /api/export/dia y extensión .dia)
Invoke-WebRequest -Method Post http://localhost:8000/api/export/docx `
  -ContentType 'application/json; charset=utf-8' `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) `
  -OutFile .\diagrama.docx
```

---

## Puesta en marcha rápida

### Requisitos previos

- **Python** `>= 3.11` (entorno probado con `3.14.2`)
- **Node.js** LTS y **`pnpm`** (`https://pnpm.io`)

### 1. Instalar dependencias

**Backend** (en `backend/`):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
```

**Frontend** (en `frontend/`):

```powershell
cd frontend
pnpm install
```

### 2. Iniciar en un solo clic (Windows)

Con ambos entornos instalados, ejecuta [`dev.bat`](dev.bat) desde la raíz del proyecto (doble clic o desde terminal):

```powershell
.\dev.bat
```

Esto abre automáticamente dos consolas:

- **Backend:** `http://localhost:8000` (Swagger en `http://localhost:8000/docs`)
- **Frontend:** `http://localhost:5173` (con proxy `/api` → `http://localhost:8000`)

> **Tip:** Define la variable de entorno `DEV_NO_OPEN=1` antes de ejecutar `dev.bat` si prefieres que no abra el navegador automáticamente.

### 3. Iniciar manualmente por separado

```powershell
# Terminal 1 — Backend
cd backend
.\.venv\Scripts\python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend
cd frontend
pnpm run dev
```

### Variables de entorno disponibles

| Variable | Componente | Valor por defecto | Descripción |
|---|---|---|---|
| `CORS_ORIGINS` | Backend | `http://localhost:5173,http://127.0.0.1:5173` | Orígenes permitidos separados por comas |
| `DEV_NO_OPEN` | `dev.bat` | *(no definida)* | Si está definida, omite `--open` al lanzar Vite |

---

<a id="pruebas-y-calidad"></a>

## Pruebas y calidad

### Backend (`pytest`)

```powershell
cd backend
.\.venv\Scripts\python -m pytest
```

Ocho archivos de prueba cubren `/api/health` y CORS, validación estructurada y del IR, integridad y **paridad TS ↔ Python** del catálogo, conversión de unidades, servicio de exportación, generación `.docx`/`.dia` con las 28 figuras y endpoints REST (`/api/validate` y `/api/export/{format_name}`).

> **Estado verificado:** `110 passed` en la suite de backend (`pytest`).

### Frontend (`vitest`, `tsc`, `oxlint`, `vite build`)

```powershell
cd frontend
pnpm run test       # pruebas unitarias y de integración con Vitest
pnpm run typecheck  # verificación estricta de tipos (tsc --noEmit)
pnpm run lint       # análisis estático con Oxlint
pnpm run build      # typecheck + build de producción en dist/
```

> **Estado verificado:** `17` archivos de prueba y `131 passed` en Vitest.

---

## Extender con un nuevo formato de exportación

Gracias al patrón **Strategy** en `backend/app/exporters/`, añadir un formato como `.svg`, `.drawio` o `.pdf` requiere solo 2 pasos:

1. Crear una subclase de `DiagramExporter` en `backend/app/exporters/` implementando las propiedades `media_type` y `file_extension` y el método `export(doc: DiagramDocument) -> bytes`.
2. Registrar la instancia en `_EXPORTERS` dentro de `backend/app/exporters/factory.py` usando como clave el nombre del formato (el mismo que irá en `/api/export/{format_name}`).

El endpoint `POST /api/export/{format_name}` la expondrá automáticamente; `export_service.py` se encarga del saneado del nombre, la cabecera `Content-Disposition` y el tipo MIME.

---

## Hoja de ruta

Consulta [`PLAN_DE_DESARROLLO.md`](PLAN_DE_DESARROLLO.md) para el diseño técnico completo por fases. Siguientes mejoras previstas:

- Validación visual continua en Microsoft Word, LibreOffice Writer y Dia Diagram Editor para cada una de las 28 figuras.
- Empaquetado con Docker / `docker-compose.yml` y pipeline de CI (`tsc --noEmit`, `oxlint`, `vite build`, `vitest`, `pytest`).
- Nuevas estrategias de exportación: **SVG**, **PNG** y **Draw.io (`.drawio`)**.

---

## Repositorio y licencia

- **Repositorio:** [github.com/Lz-27/Diagramalo](https://github.com/Lz-27/Diagramalo)
- **Licencia:** Por definir (actualmente no se incluye un archivo `LICENSE` en el repositorio).

<div align="center">
  <img
    src="https://capsule-render.vercel.app/api?type=waving&color=0:0c5c8a,50:2563eb,100:4338ca&height=100&section=footer"
    alt=""
    width="100%"
  />
</div>
