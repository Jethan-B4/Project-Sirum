// Shared volumes use file URIs. Private originals live under the app's internal files directory.
export function isLinkedBook(uri?: string | null) {
  return !!uri && /^(?:content:|file:\/{1,3}(?:storage|mnt|sdcard)\/)/i.test(uri);
}
