import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline Service Worker safely (skips silently in restricted third-party iframes)
try {
  if ('serviceWorker' in navigator && window.self === window.top) {
    registerSW({
      immediate: true,
      onRegisterError: () => {
        // Ignore service worker restrictions in sandboxed environments
      },
    });
  }
} catch {
  // Ignore cross-origin frame access errors
}

class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#0d111a] text-slate-100 p-6">
          <div className="max-w-md rounded-lg border border-rose-500/50 bg-[#131926] p-6 text-center space-y-3">
            <h2 className="text-lg font-bold text-amber-300">Unable to Start Game</h2>
            <p className="text-xs text-slate-300 break-words">{this.state.error.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <GameErrorBoundary>
    <App />
  </GameErrorBoundary>,
);
