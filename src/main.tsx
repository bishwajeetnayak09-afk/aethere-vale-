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

createRoot(document.getElementById('root')!).render(<App />);
