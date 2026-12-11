import { useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';

import Header from './components/Header.jsx';
import SpeechRecognition from './components/SpeechRecognition.jsx';
import Dashboard from './components/Dashboard.jsx';
import useTheme from './hooks/useTheme.js';
import { pingBackend } from './api/axiosClient.js';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [apiStatus, setApiStatus] = useState('connecting');
  // Bumped after each successful save so the dashboard reloads.
  const [refreshKey, setRefreshKey] = useState(0);

  // Wake a sleeping backend (Render free tier) as soon as the page opens.
  useEffect(() => {
    let cancelled = false;
    pingBackend()
      .then(() => !cancelled && setApiStatus('online'))
      .catch(() => !cancelled && setApiStatus('offline'));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' },
        }}
      />
      <Header theme={theme} onToggleTheme={toggleTheme} apiStatus={apiStatus} />
      <main className="container main">
        <SpeechRecognition onSaved={() => setRefreshKey((k) => k + 1)} />
        <Dashboard refreshKey={refreshKey} />
      </main>
      <footer className="footer container">
        Built with React, Spring Boot and MySQL · Speech recognition by the browser's Web Speech API
      </footer>
    </>
  );
}
