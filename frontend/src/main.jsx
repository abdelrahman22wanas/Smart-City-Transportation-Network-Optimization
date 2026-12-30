import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Screens that aren't rebuilt yet stay reachable at ?classic=<name>.
const showClassic = new URLSearchParams(window.location.search).has('classic');
const load = showClassic ? import('./App.jsx') : import('./app/Shell.jsx');

load.then(({ default: Root }) => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});
