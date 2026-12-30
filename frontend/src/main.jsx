import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// The redesign lives behind ?next until its first full screen is ready.
const showNext = new URLSearchParams(window.location.search).has('next');
const load = showNext ? import('./app/Shell.jsx') : import('./App.jsx');

load.then(({ default: Root }) => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});
