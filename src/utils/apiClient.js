import { supabase } from './supabaseClient';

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
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  } catch {
    // Non-fatal: falls back to unauthenticated headers if session lookup fails
  }

  return fetch(url, {
    ...options,
    headers,
  });
}
