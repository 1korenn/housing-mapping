import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { PublicMapPage } from './pages/PublicMapPage';

const AdminPage = lazy(() => import('./pages/AdminPage'));

function getNormalizedPath(): string {
  const path = window.location.pathname.replace(/\/+$/, '');
  return path.length > 0 ? path : '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => getNormalizedPath());
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(getNormalizedPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const target = path === '/' ? '/' : path.replace(/\/+$/, '');
    if (window.location.pathname !== target) {
      window.history.pushState({}, '', target);
    }
    setCurrentPath(target);
  }, []);

  const handleResetView = useCallback(() => {
    setResetSignal((count) => count + 1);
  }, []);

  const isAdminRoute = currentPath === '/admin';

  return (
    <div className="h-dvh w-full flex flex-col bg-cream text-dark-brown overflow-hidden">
      <Navbar
        currentPath={currentPath}
        onNavigate={navigate}
        onResetView={isAdminRoute ? undefined : handleResetView}
      />

      {isAdminRoute ? (
        <Suspense
          fallback={
            <main className="flex-1 flex items-center justify-center bg-cream text-sm font-medium text-brown">
              Loading admin workspace…
            </main>
          }
        >
          <AdminPage />
        </Suspense>
      ) : (
        <PublicMapPage resetSignal={resetSignal} />
      )}

      <Footer />
    </div>
  );
}
