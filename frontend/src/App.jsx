import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import Navbar from './components/Navbar';
import AiChatWidget from './components/AiChatWidget';
import HomePage from './pages/HomePage';
import RoomsPage from './pages/RoomsPage';
import JoiningStepsPage from './pages/JoiningStepsPage';
import RulesPage from './pages/RulesPage';
import ContactPage from './pages/ContactPage';
import LocationPage from './pages/LocationPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ResidentDashboard from './pages/ResidentDashboard';
import OwnerDashboard from './pages/OwnerDashboard';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-12 text-center text-sm text-ink-500">Loading session...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'OWNER' ? '/owner' : '/resident'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="min-h-screen bg-white flex flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/joining-steps" element={<JoiningStepsPage />} />
              <Route path="/rules" element={<RulesPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/location" element={<LocationPage />} />
              <Route path="/visit" element={<Navigate to="/location" replace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route
                path="/resident"
                element={
                  <ProtectedRoute role="CUSTOMER">
                    <ResidentDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner"
                element={
                  <ProtectedRoute role="OWNER">
                    <OwnerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="border-t border-neutral-200 bg-white py-6 text-center text-xs text-ink-500">
            © {new Date().getFullYear()} Atulyam PG · Privacy · Terms · Owner-approved access &amp; encrypted ID storage
          </footer>
          <AiChatWidget />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
