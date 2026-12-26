// Public pages other than home are each in their own chunk, fetched ahead of navigation so it stays
// instant. HomePage is bundled with the app: lazy, it cost the home page an extra round trip.
import { lazy } from 'react';
import { fetchChunk, preload } from '../lib/chunks';

const load = {
  listings: () => import('./ListingsPage'),
  property: () => import('./PropertyPage'),
  about: () => import('./AboutPage'),
  contact: () => import('./ContactPage'),
  notFound: () => import('./NotFoundPage'),
};
const page = (loader) => lazy(() => fetchChunk(loader));

export { default as HomePage } from './HomePage';
export const ListingsPage = page(load.listings);
export const PropertyPage = page(load.property);
export const AboutPage = page(load.about);
export const ContactPage = page(load.contact);
export const NotFoundPage = page(load.notFound);

function preloadLink(event) {
  const href = event.target.closest?.('a[href]')?.getAttribute('href');
  const match = href?.match(/^#?\/(listings|property|about|contact)(?=[/?]|$)/);
  if (match) preload(load[match[1]]);
}

/** Preload a page when its link is hovered, focused or touched, and the likely next pages when idle. */
export function preloadPages() {
  const events = ['pointerover', 'focusin', 'touchstart'];
  events.forEach((e) => document.addEventListener(e, preloadLink, { passive: true }));

  let timer;
  const idle = () => {
    const net = navigator.connection;
    if (net?.saveData || net?.effectiveType?.includes('2g')) return;
    preload(load.listings);
    preload(load.property);
  };
  const schedule = () => {
    timer = setTimeout(() => (window.requestIdleCallback || idle)(idle), 2000);
  };
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });

  return () => {
    events.forEach((e) => document.removeEventListener(e, preloadLink));
    window.removeEventListener('load', schedule);
    clearTimeout(timer);
  };
}
