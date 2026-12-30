import { useEffect, useRef } from 'react';
import { NetworkProvider, useNetworkState } from './network.jsx';
import { SECTIONS } from './sections.jsx';
import { useHashRoute } from './useHashRoute.js';
import { Stage, StageProvider } from '../map/Stage.jsx';
import { Notice } from '../ui/index.jsx';
import '../styles/tokens.css';
import '../styles/shell.css';
import '../styles/ui.css';
import '../styles/map.css';

const SECTION_IDS = SECTIONS.map((section) => section.id);

function Layout() {
  const current = useHashRoute(SECTION_IDS);
  const { status, message, retry } = useNetworkState();
  const { label, Panel } = SECTIONS.find((section) => section.id === current);
  const panel = useRef(null);

  useEffect(() => {
    document.title = `${label} | Smart City Cairo`;
    panel.current?.scrollTo(0, 0);
  }, [label]);

  return (
    <div className="shell">
      <a className="skip-link" href="#panel" onClick={(event) => { event.preventDefault(); panel.current.focus(); }}>
        Skip to tools
      </a>
      <header className="masthead">
        <p className="wordmark">Smart City Cairo</p>
        <nav aria-label="Tools">
          <ul className="tabs">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#/${section.id}`} aria-current={section.id === current ? 'page' : undefined}>
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="panel" id="panel" ref={panel} tabIndex={-1}>
        {status === 'loading' && <p role="status">Loading the network…</p>}
        {status === 'error' && <Notice action="Try again" onAction={retry}>{message}</Notice>}
        {status === 'ready' && <Panel key={current} />}
      </main>
      <Stage />
    </div>
  );
}

export default function Shell() {
  return (
    <NetworkProvider>
      <StageProvider>
        <Layout />
      </StageProvider>
    </NetworkProvider>
  );
}
