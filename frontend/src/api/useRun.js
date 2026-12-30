import { useCallback, useEffect, useRef, useState } from 'react';
import { get } from './http.js';

/**
 * Runs backend requests on demand. `run` takes one or more [path, params]
 * pairs; `data` is their responses in order. A newer run replaces an older one.
 */
export function useRun() {
  const [state, setState] = useState({ status: 'idle', data: null });
  const active = useRef(null);

  const run = useCallback(async (...requests) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setState((now) => ({ ...now, status: 'running' }));
    try {
      const data = await Promise.all(
        requests.map(([path, params]) => get(path, params, { signal: controller.signal })),
      );
      if (!controller.signal.aborted) setState({ status: 'done', data });
    } catch (error) {
      if (!controller.signal.aborted) setState({ status: 'failed', data: null, message: error.message });
    }
  }, []);

  const clear = useCallback(() => {
    active.current?.abort();
    setState({ status: 'idle', data: null });
  }, []);

  useEffect(() => () => active.current?.abort(), []);
  return { ...state, busy: state.status === 'running', run, clear };
}
