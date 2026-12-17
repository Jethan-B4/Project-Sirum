import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import test from 'node:test';

const vault = new Map();
let failAfter = Infinity;
export { randomUUID };
export const CryptoDigestAlgorithm = { SHA256: 'SHA-256' };
export const digestStringAsync = async (_, value) => createHash('sha256').update(value).digest('hex');
export const getItemAsync = async key => vault.get(key) ?? null;
export const deleteItemAsync = async key => { vault.delete(key); };
export const setItemAsync = async (key, value) => {
  assert.ok(Buffer.byteLength(value) < 2048);
  if (--failAfter === 0) throw new Error('Keychain rejected write');
  vault.set(key, value);
};

const client = createClient('https://example.supabase.co', 'offline-test', {
  auth: { flowType: 'pkce', autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});
let callback;
let exchanged;
export const supabase = { auth: {
  signInWithOAuth: args => client.auth.signInWithOAuth(args),
  exchangeCodeForSession: async (code, options) => {
    assert.ok(options.flowId);
    exchanged = code;
    return { data: { session: {} } };
  },
} };
export async function openAuthSessionAsync(raw, redirect) {
  const url = new URL(raw);
  assert.equal(url.searchParams.get('provider'), 'google');
  assert.equal(url.searchParams.get('redirect_to'), 'sirum:///settings-sync');
  assert.equal(redirect, url.searchParams.get('redirect_to'));
  assert.equal(url.searchParams.get('code_challenge_method'), 's256');
  return callback;
}

const hook = registerHooks({ resolve(specifier, context, next) {
  if (['expo-crypto','expo-secure-store','expo-web-browser','./supabase'].includes(specifier)) {
    return { url: import.meta.url, shortCircuit: true };
  }
  return next(specifier, context);
} });
test.after(() => hook.deregister());

test('secure session rotation preserves the old session on interrupted writes and deletes all parts on sign-out', async () => {
  const { authStorage } = await import('../src/auth/authStorage.ts');
  const session = '🎧'.repeat(1800);
  await authStorage.setItem('auth', session);
  assert.equal(await authStorage.getItem('auth'), session);
  failAfter = 2;
  await assert.rejects(authStorage.setItem('auth', 'new'.repeat(900)), /rejected/);
  assert.equal(await authStorage.getItem('auth'), session);
  failAfter = Infinity;
  await authStorage.setItem('auth', 'replacement');
  assert.equal(await authStorage.getItem('auth'), 'replacement');
  await authStorage.removeItem('auth');
  assert.equal(vault.size, 0);
});

test('Google login builds an S256 challenge and exchanges only a code returned to the expected mobile route', async () => {
  const { signInWithGoogle } = await import('../src/auth/google.ts');
  callback = { type: 'cancel' };
  await signInWithGoogle();
  callback = { type: 'success', url: 'sirum://other/settings-sync?code=test' };
  await assert.rejects(signInWithGoogle);
  assert.equal(exchanged, undefined);
  callback = { type: 'success', url: 'sirum:///settings-sync?code=approved' };
  await signInWithGoogle();
  assert.equal(exchanged, 'approved');
});
