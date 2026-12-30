import { Suspense, createContext, lazy, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { restingScene } from './scene.js';
import { useNetworkState } from '../app/network.jsx';

// Losing the map must not take the tools with it.
const NoMap = () => <p className="map-problem" role="status">The map didn’t load. Reload the page to try again. The tools and results still work.</p>;
const CityMap = lazy(() => import('./CityMap.jsx').catch(() => ({ default: NoMap })));
const StageContext = createContext(null);

export function StageProvider({ children }) {
  const [scene, setScene] = useState(null);
  const [footer, setFooter] = useState(null);
  const onPick = useRef(null);
  const [pickable, setPickable] = useState(false);
  const value = useMemo(
    () => ({ scene, setScene, footer, setFooter, onPick, pickable, setPickable }),
    [scene, footer, pickable],
  );
  return <StageContext.Provider value={value}>{children}</StageContext.Provider>;
}

/** The map area. Stays mounted while sections change, so the map never reloads. */
export function Stage() {
  const { scene, setFooter, onPick, pickable } = useContext(StageContext);
  const { network } = useNetworkState();
  return (
    <div className="stage">
      {network && (
        <Suspense fallback={<p className="map-problem" role="status">Loading the map…</p>}>
          <CityMap
            nodes={network.nodes}
            scene={scene ?? restingScene(network)}
            onPick={pickable ? (key) => onPick.current?.(network.nodes.find((n) => String(n.id) === key).id) : null}
          />
        </Suspense>
      )}
      <div className="stage-footer" ref={setFooter} />
    </div>
  );
}

/** Draw a scene for as long as the calling section is mounted. Memoize it. */
export function useScene(scene, onPick) {
  const stage = useContext(StageContext);
  const { setScene, setPickable } = stage;
  const canPick = Boolean(onPick);
  useEffect(() => setScene(scene), [scene, setScene]);
  useEffect(() => {
    stage.onPick.current = onPick;
  });
  useEffect(() => {
    setPickable(canPick);
    return () => setPickable(false);
  }, [canPick, setPickable]);
  useEffect(() => () => setScene(null), [setScene]);
}

/** Puts its children along the bottom of the map. */
export function StageFooter({ children }) {
  const { footer } = useContext(StageContext);
  return footer ? createPortal(children, footer) : null;
}

/** What the line colours on the map mean. `items` is a list of { label, color }. */
export function Legend({ title, items }) {
  return (
    <StageFooter>
      <div className="legend">
        <p>{title}</p>
        <ul>
          {items.map(({ label, color, dashed, dot }) => (
            <li key={label}>
              <span className={`key${dashed ? ' dashed' : ''}${dot ? ' dot' : ''}`} style={{ '--key': color }} />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </StageFooter>
  );
}
