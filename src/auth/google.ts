import * as Crypto from 'expo-crypto';
import { openAuthSessionAsync } from 'expo-web-browser';
import { supabase } from './supabase';

const callback = 'sirum:///settings-sync';

// Auth JS otherwise falls back to plain PKCE on runtimes lacking Web Crypto.
function ensurePKCE() {
  const webCrypto = globalThis.crypto ?? {};
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: webCrypto, configurable: true });
  if (!webCrypto.getRandomValues) Object.defineProperty(webCrypto, 'getRandomValues', { value: Crypto.getRandomValues });
  if (!webCrypto.subtle) {
    Object.defineProperty(webCrypto, 'subtle', { configurable: true, value: {
      digest(algorithm: string, data: Uint8Array<ArrayBuffer>) {
        if (algorithm !== 'SHA-256') throw new Error('Unsupported digest');
        return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data);
      },
    } });
  }
}

export async function signInWithGoogle() {
  ensurePKCE();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callback, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data.url || new URL(data.url).searchParams.get('code_challenge_method') !== 's256') {
    throw new Error('Could not start secure sign-in.');
  }
  const result = await openAuthSessionAsync(data.url, callback);
  if (result.type !== 'success') return;
  const url = new URL(result.url);
  const code = url.searchParams.get('code');
  if (!code || url.protocol !== 'sirum:' || url.host || url.pathname !== '/settings-sync') {
    throw new Error('Google sign-in was not completed.');
  }
  const exchange = await supabase.auth.exchangeCodeForSession(code, data.flowId ? { flowId: data.flowId } : undefined);
  if (exchange.error || !exchange.data.session) throw new Error('The sign-in link expired. Please try again.');
}
