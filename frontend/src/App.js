import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { TransactionProvider } from './context/TransactionContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { GoalsProvider } from './context/GoalsContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import MobileNav from './components/MobileNav';
import ToastContainer from './components/Toast';
import RouteErrorBoundary from './components/RouteErrorBoundary';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Reports = lazy(() => import('./pages/Reports'));
const Goals = lazy(() => import('./pages/Goals'));
const AIAssistant = lazy(() => import('./pages/AIAssistant'));
const Settings = lazy(() => import('./pages/Settings'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));

function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const savedTheme = localStorage.getItem('theme') || 'light';
      document.documentElement.setAttribute('data-theme', savedTheme);
      return savedTheme;
    } catch (error) {
      console.warn('localStorage not available:', error);
      return 'light';
    }
  });

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    try {
      localStorage.setItem('theme', newTheme);
    } catch (error) {
      console.warn('Failed to save theme:', error);
    }
    document.documentElement.setAttribute('data-theme', newTheme);
    return newTheme;
  };

  useEffect(() => {
    const handleThemeChange = (event) => {
      setTheme(event.detail);
    };
    
    window.addEventListener('themeChange', handleThemeChange);
    return () => window.removeEventListener('themeChange', handleThemeChange);
  }, []);

  return (
    <AuthProvider>
      <SettingsProvider>
        <GoalsProvider>
          <ToastProvider>
            <TransactionProvider>
              <AppContent theme={theme} onToggleTheme={toggleTheme} />
            </TransactionProvider>
          </ToastProvider>
        </GoalsProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}

function AppContent({ theme, onToggleTheme }) {
  const { isAuthenticated, loading } = useAuth();
  const { updatePreferences } = useSettings();
  const [showLogin, setShowLogin] = useState(true);
  const location = useLocation();

  const handleToggleTheme = () => {
    const nextTheme = onToggleTheme();
    if (isAuthenticated && nextTheme) {
      updatePreferences({ theme: nextTheme });
    }
  };

  useEffect(() => {
    setShowLogin(!isAuthenticated);
  }, [isAuthenticated]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div>Loading...</div>
      </div>
    );
  }

  if (showLogin) {
    if (location.pathname === '/privacy') {
      return (
        <div className="app" data-theme={theme}>
          <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-500)' }}>Loading...</div>}>
            <PrivacyPolicy isStandalone />
          </Suspense>
          <ToastContainer />
        </div>
      );
    }
    return (
      <>
        <Login onLogin={() => setShowLogin(false)} />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="app" data-theme={theme}>
      <Header theme={theme} onToggleTheme={handleToggleTheme} />
      <div className="main-layout">
        <Sidebar />
        <main className="main-content">
          <RouteErrorBoundary>
            <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-500)' }}>Loading...</div>}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/transactions" element={<Transactions />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/goals" element={<Goals />} />
                <Route path="/ai-assistant" element={<AIAssistant />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
      <MobileNav />
      <ToastContainer />
    </div>
  );
}

export default App;