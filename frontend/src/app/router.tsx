import { Route, Routes } from 'react-router-dom'
import { AdminLayout } from './layouts/AdminLayout.tsx'
import { AppLayout } from './layouts/AppLayout.tsx'
import { AuthLayout } from './layouts/AuthLayout.tsx'
import { PublicLayout } from './layouts/PublicLayout.tsx'
import { ProtectedRoute } from './ProtectedRoute.tsx'
import { RoleRoute } from './RoleRoute.tsx'
import { SessionThemeSync } from './SessionThemeSync.tsx'
import { DashboardPage } from '../pages/DashboardPage.tsx'
import { EditorPage } from '../pages/EditorPage.tsx'
import { LandingPage } from '../pages/LandingPage.tsx'
import { LoginPage } from '../pages/LoginPage.tsx'
import { NotFoundPage } from '../pages/NotFoundPage.tsx'
import { OAuthCallbackPage } from '../pages/OAuthCallbackPage.tsx'
import { PlantillasPage } from '../pages/PlantillasPage.tsx'
import { ProfilePage } from '../pages/ProfilePage.tsx'
import { RecoverPage } from '../pages/RecoverPage.tsx'
import { RegisterPage } from '../pages/RegisterPage.tsx'
import { SharedDiagramPage } from '../pages/SharedDiagramPage.tsx'
import { ToolRoutePage } from '../pages/ToolRoutePage.tsx'
import { AdminAuditPage } from '../pages/admin/AdminAuditPage.tsx'
import { AdminOverviewPage } from '../pages/admin/AdminOverviewPage.tsx'
import { AdminUsersPage } from '../pages/admin/AdminUsersPage.tsx'

/**
 * Mapa completo de rutas de la Fase 1: portada pública, acceso, zona privada
 * protegida, editor por herramienta y panel de administración con RBAC.
 */
export function AppRoutes() {
  return (
    <>
      <SessionThemeSync />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/plantillas" element={<PlantillasPage />} />
          <Route path="/s/:slug" element={<SharedDiagramPage />} />
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/recuperar" element={<RecoverPage />} />
          <Route path="/auth/oauth/callback" element={<OAuthCallbackPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/app" element={<DashboardPage />} />
            <Route path="/app/perfil" element={<ProfilePage />} />
          </Route>

          <Route path="/app/flujos" element={<EditorPage />} />
          <Route path="/app/p/:projectId" element={<EditorPage />} />
          <Route path="/app/:toolKind" element={<ToolRoutePage />} />

          <Route element={<AdminLayout />}>
            <Route
              path="/admin"
              element={
                <RoleRoute permission="analytics:view_global">
                  <AdminOverviewPage />
                </RoleRoute>
              }
            />
            <Route
              path="/admin/usuarios"
              element={
                <RoleRoute permission="users:read">
                  <AdminUsersPage />
                </RoleRoute>
              }
            />
            <Route
              path="/admin/auditoria"
              element={
                <RoleRoute permission="audit:read">
                  <AdminAuditPage />
                </RoleRoute>
              }
            />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
