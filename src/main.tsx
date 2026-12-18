import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { Providers } from '@/app/providers';
import { router } from '@/app/router';
import { reloadForNewBuild } from '@/features/system/system-pages';
import './index.css';

window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewBuild(window.location.pathname)) event.preventDefault();
});

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing');

createRoot(root).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
