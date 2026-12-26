/**
 * Shared by the /api functions (the leading underscore stops Vercel serving this file as a route).
 *
 * They put Vercel's CDN in front of the API's public reads, so visitors get a cached copy at once
 * even while the API (Render free plan) is asleep. Only good answers are cached: for 60 s as fresh,
 * then for a day the old copy is still served while a new one is fetched (or if the API is failing).
 */
/* global process */
const API = (process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || 'https://rayreal-backend.onrender.com').replace(/\/$/, '');
const TIMEOUT = 55_000; // long enough for a cold start, inside the 60 s function limit (vercel.json)

export function reply(status, body, cdn) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cdn ? 'public, max-age=0, must-revalidate' : 'no-store',
  };
  if (cdn) headers['Vercel-CDN-Cache-Control'] = cdn;
  return new Response(body, { status, headers });
}

export const fail = (status, message) => reply(status, JSON.stringify({ message }));

/** GETs `path` from the API, forwarding nothing from the visitor. `isValid` guards what gets cached. */
export async function proxy(path, isValid) {
  try {
    const res = await fetch(`${API}${path}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT) });
    if (res.status === 404) return fail(404, 'Property not found');
    if (res.status !== 200) return fail(502, 'The API returned an error');
    const text = await res.text();
    if (!isValid(JSON.parse(text))) return fail(502, 'The API returned an unexpected response');
    return reply(200, text, 's-maxage=60, stale-while-revalidate=86400, stale-if-error=86400');
  } catch (e) {
    return e?.name === 'TimeoutError' ? fail(504, 'The API took too long') : fail(502, 'Could not read from the API');
  }
}
