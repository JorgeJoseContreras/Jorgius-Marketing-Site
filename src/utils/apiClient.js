import { supabase } from './supabaseClient.js';

export const BACKEND_BASE_URL = 'https://notification-assistant.onrender.com';

/**
 * Fetches backend API endpoints while automatically attaching the active
 * Supabase session JWT when present. Safe both before and after backend JWT cutover.
 */
export async function portalFetch(pathOrUrl, options = {}) {
  const url = pathOrUrl.startsWith('http')
    ? pathOrUrl
    : `${BACKEND_BASE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;

  const headers = new Headers(options.headers || {});
  const endpoint = new URL(url);
  if (endpoint.origin !== BACKEND_BASE_URL) {
    throw new Error('Unexpected portal API origin');
  }
  const publicStatus = endpoint.pathname === '/api/system-status'
    && (options.method || 'GET').toUpperCase() === 'GET';
  if (!publicStatus && !headers.has('Authorization')) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    const token = data?.session?.access_token;
    if (!token) throw new Error('Sign in again to continue.');
    headers.set('Authorization', `Bearer ${token}`);
  }

  return fetch(url, {
    ...options,
    redirect: 'error',
    headers,
  });
}
