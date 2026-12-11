import {StrictMode} from 'react';
import {createRoot, hydrateRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import './index.css';
import { installFbqGuard } from './utils/fbqGuard';

installFbqGuard();

import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

// Global listener for dynamic import (chunk) failures
// This occurs when a new deployment happens and a user still has an old index.html
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    console.error('[Sulta] Dynamic import failed, reloading page...', event);
    window.location.reload();
  });

  // Catch generic script load errors that might not be caught by vite:preloadError
  window.addEventListener('error', (e) => {
    if (e.target && (e.target as any).tagName === 'SCRIPT') {
      const src = (e.target as any).src;
      if (src && (src.includes('assets/') || src.includes('ProductPage'))) {
        console.warn('[Sulta] Script load error detected, attempting recovery...', src);
        window.location.reload();
      }
    }
  }, true);

  // Reset auto-reload flag on successful load
  sessionStorage.removeItem('sulta_auto_reload_chunk');
}

const container = document.getElementById('root')!;

const app = (
  <StrictMode>
    <ErrorBoundary>
      <HelmetProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </HelmetProvider>
    </ErrorBoundary>
  </StrictMode>
);

// The homepage arrives with markup the build already rendered (scripts/prerender.ts).
// Hydrating reuses that DOM, so React does not throw it away and paint a second time.
// Every other route, and the dev server, still gets a normal client render.
if (container.dataset.prerendered === 'home') {
  hydrateRoot(container, app, {
    onRecoverableError: (error, info) => {
      console.warn('[Sulta] Hydration recovered with a client render:', error, info);
    },
  });
} else {
  createRoot(container).render(app);
}
