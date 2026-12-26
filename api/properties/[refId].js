/** GET /api/properties/:refId — one listing, cached on Vercel's CDN. */
import { fail, proxy } from '../_upstream.js';

const REF = /^RR-\d{4,}$/i;

export function GET(request) {
  const url = new URL(request.url);
  // Vercel may hand over either the visitor's path or the route's own path plus ?refId=.
  const last = url.pathname.split('/').filter(Boolean).pop();
  const refId = (REF.test(last) ? last : url.searchParams.get('refId') || '').toUpperCase();
  if (!REF.test(refId)) return fail(404, 'Property not found');
  return proxy(`/api/properties/${refId}`, (p) => typeof p?.refId === 'string' && p.refId.toUpperCase() === refId);
}
