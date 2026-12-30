import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import App from './App';
import { bindQueryCachePersistence, hydrateQueryCache } from './utils/queryCache';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 10 * 60_000,
      gcTime: 24 * 60 * 60_000,
    },
    mutations: {
      retry: 0,
    },
  },
});

hydrateQueryCache(queryClient);
bindQueryCachePersistence(queryClient);

// Register audio-only Service Worker (caches strictly /audio/*.mp3, never HTML/JS/API).
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw-audio.js', { scope: '/' }).catch(() => {
      // Non-fatal: app falls back cleanly to RAM Blob cache + Cache API.
    });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
