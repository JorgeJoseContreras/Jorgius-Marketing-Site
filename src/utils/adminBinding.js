export async function bindRosterAccount(portalFetch, account, enteredPhone) {
  const phone = enteredPhone.trim();
  if (!account?.id || String(account.id).startsWith('db-') || account.bound_phone || !phone) {
    throw new Error('Select an unbound Supabase account and enter its roster phone.');
  }
  const res = await portalFetch(`/api/admin/supabase/users/${encodeURIComponent(account.id)}/binding`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  if (res.status === 401) throw new Error('Sign in again to continue.');
  if (res.status === 403) throw new Error('Admin access is required to bind an account.');
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body.detail || `HTTP ${res.status}`);
}
