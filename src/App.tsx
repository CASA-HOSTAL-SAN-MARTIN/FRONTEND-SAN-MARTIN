import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { SolicitudesPage } from './pages/SolicitudesPage';
import { CamasPage } from './pages/CamasPage';
import { ContratosPage } from './pages/ContratosPage';
import { AspirantesPage } from './pages/AspirantesPage';
import { ListaEsperaPage } from './pages/ListaEsperaPage';
import { LoginPage } from './pages/LoginPage';
import { PagosPage } from './pages/PagosPage';
import { EstadoCuentaPage } from './pages/EstadoCuentaPage';
import { ConvivenciaPage } from './pages/ConvivenciaPage';
import { BecasPage } from './pages/BecasPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { roleAccess } from './auth/roleAccess';
import { RoleDashboard } from './pages/RoleDashboard';
import { SetPasswordPage } from './pages/SetPasswordPage';
import { MiSolicitudPage } from './pages/MiSolicitudPage';
import { GestionSolicitudesPage } from './pages/GestionSolicitudesPage';
import { ConsultarCupoPage } from './pages/ConsultarCupoPage';
import { ReportesDanosPage } from './pages/ReportesDanosPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Routes>
          {/* Rutas públicas */}
          <Route path="/" element={<HomePage />} />
          <Route path="/solicitar-cupo" element={<SolicitudesPage />} />
          <Route path="/consultar-cupo" element={<ConsultarCupoPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/establecer-contrasena" element={<SetPasswordPage />} />

          {/* Rutas protegidas */}
          <Route
            path="/mi-solicitud"
            element={
              <ProtectedRoute roles={roleAccess.residents}>
                <MainLayout><MiSolicitudPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/solicitudes"
            element={
              <ProtectedRoute roles={roleAccess.solicitudes}>
                <MainLayout><GestionSolicitudesPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/panel"
            element={
              <ProtectedRoute>
                <MainLayout><RoleDashboard /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/camas"
            element={
              <ProtectedRoute roles={roleAccess.beds}>
                <MainLayout><CamasPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/contratos"
            element={
              <ProtectedRoute roles={roleAccess.contracts}>
                <MainLayout><ContratosPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/aspirantes"
            element={
              <ProtectedRoute roles={roleAccess.aspirants}>
                <MainLayout><AspirantesPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/lista-espera"
            element={
              <ProtectedRoute roles={roleAccess.waitlist}>
                <MainLayout><ListaEsperaPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          {/* Nuevas rutas integradas desde Feature/issue-8 */}
          <Route
            path="/pagos"
            element={
              <ProtectedRoute>
                <MainLayout><PagosPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/estado-cuenta"
            element={
              <ProtectedRoute>
                <MainLayout><EstadoCuentaPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          {/* Nueva ruta integrada desde Feature/issue-10 */}
          <Route
            path="/becas"
            element={
              <ProtectedRoute roles={roleAccess.becas}>
                <MainLayout><BecasPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          {/* Nueva ruta integrada desde Feature/issue-15 */}
          <Route
            path="/convivencia"
            element={
              <ProtectedRoute roles={roleAccess.incidentes}>
                <MainLayout><ConvivenciaPage /></MainLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/reportes-danos"
            element={
              <ProtectedRoute roles={roleAccess.damageReports}>
                <MainLayout><ReportesDanosPage /></MainLayout>
              </ProtectedRoute>
            }
          />

          {/* Fallbacks */}
          <Route path="/inicio" element={<HomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ErrorBoundary>
  );
}
