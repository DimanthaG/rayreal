/** GET /api/properties — all public listings, cached on Vercel's CDN. */
import { proxy } from './_upstream.js';

export function GET() {
  return proxy('/api/properties', (data) => Array.isArray(data?.items) && data.items.every((p) => typeof p?.refId === 'string'));
}
