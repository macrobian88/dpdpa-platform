import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext.jsx';
import { OrgProvider } from './context/OrgContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import { BrandingProvider } from './context/BrandingContext.jsx';
import AppRoutes from './routes/index.jsx';
import SessionHeartbeat from './components/SessionHeartbeat.jsx';

/**
 * Root application component.
 * Wraps the router and all context providers.
 * @returns {JSX.Element}
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OrgProvider>
          <BrandingProvider>
            <NotificationProvider>
              <SessionHeartbeat />
              <AppRoutes />
              <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
            </NotificationProvider>
          </BrandingProvider>
        </OrgProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
