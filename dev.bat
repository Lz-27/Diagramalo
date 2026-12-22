@echo off
setlocal
chcp 65001 >nul
title Diagramalo - Lanzador de desarrollo
cd /d "%~dp0"

set "BACKEND_DIR=%~dp0backend"
set "FRONTEND_DIR=%~dp0frontend"
set "PYTHON=%BACKEND_DIR%\.venv\Scripts\python.exe"

echo ============================================
echo  Diagramalo - Iniciando entorno de desarrollo
echo ============================================
echo.

if not exist "%PYTHON%" (
  echo [ERROR] No se encontró el entorno virtual del backend:
  echo         %PYTHON%
  echo.
  echo Créalo e instala las dependencias con:
  echo   cd /d "%BACKEND_DIR%"
  echo   python -m venv .venv
  echo   .venv\Scripts\python -m pip install -r requirements.txt
  echo.
  pause
  exit /b 1
)

"%PYTHON%" -c "import uvicorn" >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Faltan dependencias en el entorno virtual del backend.
  echo Instálalas con:
  echo   "%PYTHON%" -m pip install -r "%BACKEND_DIR%\requirements.txt"
  echo.
  pause
  exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules" (
  echo [ERROR] Faltan las dependencias del frontend.
  echo Instálalas con:
  echo   cd /d "%FRONTEND_DIR%"
  echo   pnpm install
  echo.
  pause
  exit /b 1
)

where pnpm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] pnpm no está disponible en el PATH.
  echo Instala pnpm ^(https://pnpm.io^) y vuelve a ejecutar este archivo.
  echo.
  pause
  exit /b 1
)

echo [1/2] Backend  -^> http://localhost:8000  ^(docs: http://localhost:8000/docs^)
start "Diagramalo - Backend" /D "%BACKEND_DIR%" cmd /k ""%PYTHON%" -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"

echo [2/2] Frontend -^> http://localhost:5173
if defined DEV_NO_OPEN (
  start "Diagramalo - Frontend" /D "%FRONTEND_DIR%" cmd /k "pnpm run dev"
) else (
  start "Diagramalo - Frontend" /D "%FRONTEND_DIR%" cmd /k "pnpm run dev -- --open"
)

echo.
echo Listo. Se abrieron dos ventanas: Backend y Frontend.
echo Cierra cada ventana ^(o pulsa Ctrl+C en ella^) para detener su servidor.
echo.
ping -n 4 127.0.0.1 >nul
exit /b 0
