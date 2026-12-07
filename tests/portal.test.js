import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { bindRosterAccount } from '../src/utils/adminBinding.js';

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './supabaseClient.js' && context.parentURL?.endsWith('/apiClient.js')) {
      return { url: 'data:text/javascript,export const supabase = {auth: {getSession: () => globalThis.testSession()}}', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { portalFetch } = await import('../src/utils/apiClient.js');
hooks.deregister();

test('portal requests enforce origin, redirects and session boundaries', async (t) => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (...args) => { requests.push(args); });
  globalThis.testSession = async () => ({ data: {} });
  t.after(() => { delete globalThis.testSession; });
  await assert.rejects(portalFetch('https://example.org/api/user'), /Unexpected portal API origin/);
  await assert.rejects(portalFetch('/api/admin/users'), /Sign in again/);
  await assert.rejects(portalFetch('/api/system-status', { method: 'POST' }), /Sign in again/);
  assert.equal(requests.length, 0);
  await portalFetch('/api/system-status');
  assert.equal(requests[0][1].headers.has('Authorization'), false);
  globalThis.testSession = async () => ({ data: { session: { access_token: 'test-token' } } });
  await portalFetch('/api/admin/users', { redirect: 'follow' });
  assert.equal(requests[1][1].redirect, 'error');
  assert.equal(requests[1][1].headers.get('Authorization'), 'Bearer test-token');
});

test('binding validates account state and reports permission failures', async () => {
  const calls = [];
  const account = { id: 'subject' };
  const send = async (...args) => { calls.push(args); return Response.json({ ok: true }); };
  await assert.rejects(bindRosterAccount(send, { ...account, bound_phone: '+15555550123' }, '5555550123'), /unbound/);
  await assert.rejects(bindRosterAccount(send, { id: 'db-123' }, '5555550123'), /unbound/);
  assert.equal(calls.length, 0);
  await bindRosterAccount(send, account, ' 5555550123 ');
  assert.equal(calls[0][0], '/api/admin/supabase/users/subject/binding');
  assert.equal(calls[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0][1].body), { phone: '5555550123' });
  for (const [status, message] of [[401, /Sign in/], [403, /Admin access/], [409, /already linked/]]) {
    await assert.rejects(bindRosterAccount(async () => Response.json({ detail: 'already linked' }, { status }), account, '5555550123'), message);
  }
});
