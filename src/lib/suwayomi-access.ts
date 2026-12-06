// Server-side Cloudflare Access service authentication, restricted to one HTTPS origin.
export async function suwayomiAccessFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const configuredOrigin = process.env.SUWAYOMI_ACCESS_ORIGIN;
  if (!configuredOrigin) return fetch(input, init);
  const origin = new URL(configuredOrigin);
  if (origin.protocol !== 'https:' || origin.username || origin.password ||
      origin.pathname !== '/' || origin.search || origin.hash) {
    throw new Error('Invalid SUWAYOMI_ACCESS_ORIGIN');
  }
  const target = new URL(input);
  if (target.origin !== origin.origin) return fetch(input, init);
  const id = process.env.SUWAYOMI_ACCESS_CLIENT_ID;
  const secret = process.env.SUWAYOMI_ACCESS_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Suwayomi Access service credentials are missing');
  const headers = new Headers(init.headers);
  headers.set('CF-Access-Client-Id', id);
  headers.set('CF-Access-Client-Secret', secret);
  // Never forward these custom headers to a redirect destination.
  return fetch(input, { ...init, headers, redirect: 'manual' });
}
