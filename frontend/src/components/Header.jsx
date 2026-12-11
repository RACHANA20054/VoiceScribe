import { AudioLines, Moon, Sun } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';

const API_BADGE = {
  connecting: { tone: 'warning', label: 'Connecting…', pulse: true },
  online: { tone: 'success', label: 'API online', pulse: false },
  offline: { tone: 'danger', label: 'API offline', pulse: false },
};

export default function Header({ theme, onToggleTheme, apiStatus }) {
  const badge = API_BADGE[apiStatus] ?? API_BADGE.connecting;

  return (
    <header className="header">
      <div className="container header-inner">
        <div className="brand">
          <AudioLines aria-hidden="true" />
          <div>
            <h1>VoiceScribe</h1>
            <p>Real-time speech to text · English · हिन्दी · Hinglish</p>
          </div>
        </div>
        <div className="header-actions">
          <StatusBadge {...badge} />
          <button
            type="button"
            className="btn btn-icon"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
        </div>
      </div>
    </header>
  );
}
