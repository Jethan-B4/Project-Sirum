import * as SecureStore from 'expo-secure-store';
import { digestStringAsync, CryptoDigestAlgorithm, randomUUID } from 'expo-crypto';

// A Google session can exceed iOS keychain item limits. Publish a new generation
// only after every chunk has been stored. Never fall back to unencrypted tokens.
type Pointer = { prefix: string; count: number };
async function pointer(key: string) {
  const name = 'sirum.' + await digestStringAsync(CryptoDigestAlgorithm.SHA256, key);
  const raw = await SecureStore.getItemAsync(name);
  return { name, current: raw ? JSON.parse(raw) as Pointer : null };
}
async function discard(old: Pointer | null) {
  if (!old) return;
  for (let i = 0; i < old.count; i++) {
    await SecureStore.deleteItemAsync(old.prefix + i).catch(() => {});
  }
}
export const authStorage = {
  async getItem(key: string) {
    const { current } = await pointer(key);
    if (!current) return null;
    const chunks = await Promise.all(Array.from({ length: current.count }, (_, i) =>
      SecureStore.getItemAsync(current.prefix + i)));
    return chunks.includes(null) ? null : chunks.join('');
  },
  async setItem(key: string, value: string) {
    const { name, current } = await pointer(key);
    const next = { prefix: 'sirum.' + randomUUID() + '.', count: 0 };
    try {
      const chars = Array.from(value);
      for (let i = 0; i < chars.length; i += 480) {
        await SecureStore.setItemAsync(next.prefix + next.count, chars.slice(i, i + 480).join(''));
        next.count++;
      }
      await SecureStore.setItemAsync(name, JSON.stringify(next));
    } catch (error) { await discard(next); throw error; }
    await discard(current);
  },
  async removeItem(key: string) {
    const { name, current } = await pointer(key);
    await SecureStore.deleteItemAsync(name);
    await discard(current);
  },
};
