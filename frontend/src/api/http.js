const BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8000' : '/_/backend');
const TIMEOUT_MS = 30000;

/** GET a backend path. Throws an Error whose message can be shown to people. */
export async function get(path, params = {}, { signal } = {}) {
  const query = new URLSearchParams(params).toString();
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}${query ? `?${query}` : ''}`, {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      error.name === 'TimeoutError'
        ? 'The server took too long to answer. Try again.'
        : 'Can’t reach the server. Check that the backend is running, then try again.',
    );
  }
  if (!response.ok) throw new Error(`The server couldn’t complete this (error ${response.status}). Try again.`);
  return response.json();
}
