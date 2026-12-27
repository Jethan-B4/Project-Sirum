// Shared volumes use file URIs. Private originals live under the app's internal files directory.
export function isLinkedBook(uri?: string | null) {
  return !!uri && /^(?:content:|file:\/{1,3}(?:storage|mnt|sdcard)\/)/i.test(uri);
}

/** A device scan must not trade a working picker grant for broad storage access.
 * Only recheck a second source when it would change an existing link. */
export async function shouldReconnect(
  previous: string | null, incoming: string, hash: string,
  exists: (uri: string) => boolean, digest: (uri: string) => Promise<string>,
) {
  if (!previous) return true;
  if (previous === incoming) return false;
  if (!isLinkedBook(previous)) return previous.startsWith('file:') && !exists(previous);
  // A picker grant or a private copy can replace a device-wide link.
  if (!isLinkedBook(incoming) || incoming.startsWith('content:')) return true;
  try { return await digest(previous) !== hash; }
  catch { return true; } // Moved file or revoked grant. Reconnect to the verified match.
}
