import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get } from '../api/http.js';

const NetworkContext = createContext(null);

function index(data) {
  const byId = (items) => new Map(items.map((item) => [item.id, item]));
  return {
    ...data,
    nodeById: byId(data.nodes),
    roadById: byId(data.roads),
    proposedById: byId(data.proposed_roads),
  };
}

/** Loads the network once and shares it with every section. */
export function NetworkProvider({ children }) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    get('/api/network', {}, { signal: controller.signal })
      .then((data) => setState({ status: 'ready', network: index(data) }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: 'error', message: error.message });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const value = useMemo(() => ({ ...state, retry }), [state, retry]);
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export const useNetworkState = () => useContext(NetworkContext);
export const useNetwork = () => useContext(NetworkContext).network;
