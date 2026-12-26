/**
 * API client for the rayreal-backend REST API.
 *
 * Public
 *   GET    /api/properties                 → { items: Property[] }   (all public listings)
 *   GET    /api/properties/:refId          → Property
 * Admin (Authorization: Bearer <Firebase ID token>)
 *   GET    /api/admin/properties           → { items: Property[] }
 *   GET    /api/admin/properties/:refId    → Property
 *   GET    /api/admin/stats                → { total, available, reserved, sold, featured }
 *   POST   /api/admin/properties           → Property            (body: PropertyInput)
 *   PUT    /api/admin/properties/:refId    → Property            (body: PropertyInput)
 *   PATCH  /api/admin/properties/:refId    → Property            (body: { status?, featured? })
 *   DELETE /api/admin/properties/:refId    → { ok: true }        (also deletes its Storage images)
 *
 * With no VITE_API_BASE_URL set, the site runs in "demo mode": an empty, in-browser store so the
 * site and admin panel can be tried without a backend. Nothing leaves the browser.
 */
import { config, isDemo } from '../config';

let tokenProvider = async () => null;
export function setTokenProvider(fn) {
  tokenProvider = fn;
}
/** Current admin's Firebase ID token (refreshed automatically by Firebase). */
export const getAuthToken = () => tokenProvider();

/** Wakes the API (Render free plan sleeps when idle) as soon as the site opens. Fire-and-forget. */
export function wakeApi() {
  if (isDemo) return;
  fetch(`${config.apiBaseUrl}/health`, { cache: 'no-store' }).catch(() => {});
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await tokenProvider();
    if (!token) throw new ApiError('Your session has expired. Please sign in again.', 401);
    headers.Authorization = `Bearer ${token}`;
  }
  let res;
  try {
    res = await fetch(`${config.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || `Request failed (${res.status})`, res.status);
  return data;
}

/* ───────────── demo store ───────────── */
const DEMO_KEY = 'rr-demo-properties-v2';
let demoStore = null;
/** Demo mode starts empty; listings added in the demo admin are kept in this browser. */
export async function initDemo() {
  if (demoStore) return;
  try {
    demoStore = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null');
  } catch {
    demoStore = null;
  }
  demoStore = Array.isArray(demoStore) ? demoStore : [];
}
function demo() {
  return demoStore;
}
function saveDemo() {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(demoStore));
  } catch {
    /* storage full or blocked: keep in memory */
  }
}
const wait = async (ms = 250) => {
  await initDemo();
  await new Promise((r) => setTimeout(r, ms));
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
function nextRef(list) {
  const max = list.reduce((m, p) => Math.max(m, parseInt(String(p.refId).slice(3), 10) || 0), 0);
  return `RR-${String(max + 1).padStart(4, '0')}`;
}
const stats = (list) => ({
  total: list.length,
  available: list.filter((p) => p.status === 'available').length,
  reserved: list.filter((p) => p.status === 'reserved').length,
  sold: list.filter((p) => p.status === 'sold').length,
  featured: list.filter((p) => p.featured).length,
});

/* ───────────── edge cache ───────────── */
// On Vercel, public reads go to the same-origin /api functions, which the CDN caches.
/* global __ON_VERCEL__ -- set in vite.config.js */
const edgeSetting = import.meta.env.VITE_EDGE_CACHE;
const EDGE = edgeSetting === 'true' || (edgeSetting !== 'false' && __ON_VERCEL__);

// After an admin change this browser reads the API directly for as long as the CDN may still hold
// an old copy (60 s fresh + 1 day stale), so the admin never sees their edit undone.
const BYPASS_KEY = 'rr-edge-bypass-until';
const BYPASS_MS = (60 + 86400) * 1000;
let bypassUntil = 0; // used when storage is blocked
export function bypassEdgeCache() {
  bypassUntil = Date.now() + BYPASS_MS;
  try {
    localStorage.setItem(BYPASS_KEY, String(bypassUntil));
  } catch {
    /* kept in memory for this page load */
  }
}
function bypassing() {
  let stored = 0;
  try {
    stored = Number(localStorage.getItem(BYPASS_KEY)) || 0;
  } catch {
    /* storage blocked */
  }
  return Date.now() < Math.max(bypassUntil, stored);
}

/**
 * Reads through the CDN, falling back to the API itself on anything but a valid answer — including
 * a 404, or a static host that serves index.html for /api/*. The API then has the final say.
 */
async function publicRead(path, isValid) {
  if (EDGE && !bypassing()) {
    try {
      const res = await fetch(path, { headers: { Accept: 'application/json' } });
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = await res.json();
        if (isValid(data)) return data;
      }
    } catch {
      /* fall back */
    }
  }
  return request(path);
}

/* ───────────── public ───────────── */
export async function listProperties() {
  if (isDemo) {
    await wait(120);
    return demo().filter((p) => p.status !== 'draft');
  }
  const data = await publicRead('/api/properties', (d) => Array.isArray(d?.items) && d.items.every((p) => typeof p?.refId === 'string'));
  return data.items || [];
}

export async function getProperty(refId) {
  if (isDemo) {
    await wait(120);
    const p = demo().find((x) => x.refId.toLowerCase() === String(refId).toLowerCase());
    if (!p) throw new ApiError('Property not found', 404);
    return p;
  }
  return publicRead(
    `/api/properties/${encodeURIComponent(refId)}`,
    (p) => String(p?.refId).toLowerCase() === String(refId).toLowerCase(),
  );
}

/* ───────────── admin ───────────── */
export const admin = {
  async list() {
    if (isDemo) return (await wait(), [...demo()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    return (await request('/api/admin/properties', { auth: true })).items || [];
  },
  async get(refId) {
    if (isDemo) {
      await wait(120);
      const p = demo().find((x) => x.refId === refId);
      if (!p) throw new ApiError('Property not found', 404);
      return structuredClone(p);
    }
    return request(`/api/admin/properties/${encodeURIComponent(refId)}`, { auth: true });
  },
  async stats() {
    if (isDemo) return (await wait(80), stats(demo()));
    return request('/api/admin/stats', { auth: true });
  },
  async create(input) {
    if (isDemo) {
      await wait();
      const list = demo();
      const now = new Date().toISOString();
      const p = { ...input, refId: nextRef(list), slug: slug(input.title), createdAt: now, updatedAt: now };
      p.id = p.refId;
      list.unshift(p);
      saveDemo();
      return p;
    }
    return request('/api/admin/properties', { method: 'POST', body: input, auth: true });
  },
  async update(refId, input) {
    if (isDemo) {
      await wait();
      const list = demo();
      const i = list.findIndex((p) => p.refId === refId);
      if (i < 0) throw new ApiError('Property not found', 404);
      list[i] = { ...list[i], ...input, slug: slug(input.title || list[i].title), updatedAt: new Date().toISOString() };
      saveDemo();
      return list[i];
    }
    return request(`/api/admin/properties/${refId}`, { method: 'PUT', body: input, auth: true });
  },
  async patch(refId, changes) {
    if (isDemo) {
      await wait(150);
      const p = demo().find((x) => x.refId === refId);
      Object.assign(p, changes, { updatedAt: new Date().toISOString() });
      saveDemo();
      return p;
    }
    return request(`/api/admin/properties/${refId}`, { method: 'PATCH', body: changes, auth: true });
  },
  async remove(refId) {
    if (isDemo) {
      await wait();
      demoStore = demo().filter((p) => p.refId !== refId);
      saveDemo();
      return { ok: true };
    }
    return request(`/api/admin/properties/${refId}`, { method: 'DELETE', auth: true });
  },
  resetDemo() {
    demoStore = [];
    saveDemo();
  },
};
