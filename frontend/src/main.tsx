import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import '@xyflow/react/dist/style.css'
import './styles/themes-ui.css'
import './styles/site.css'
import './styles/app.css'
import { AppRoutes } from './app/router.tsx'
import { AuthProvider } from './shared/auth/AuthProvider.tsx'
import { AppearanceProvider } from './shared/theme/AppearanceProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppearanceProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </AppearanceProvider>
  </StrictMode>,
)
