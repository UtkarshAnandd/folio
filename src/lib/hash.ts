/**
 * SHA-256 of the given bytes as a lowercase hex string.
 * `crypto.subtle.digest` runs off the main thread, so no extra worker is needed.
 */
export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
