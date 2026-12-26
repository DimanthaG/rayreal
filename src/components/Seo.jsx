import { useEffect } from 'react';
import { config } from '../config';

const DEFAULT_DESC =
  'Buy land, houses and commercial property across Sri Lanka with Ray Realty, a Raytronics Group company. Prices in LKR, extent in perches, clear deeds and instant WhatsApp enquiries.';

const abs = (u) => (!u ? `${config.siteUrl}/og-image.jpg` : /^https?:\/\//.test(u) ? u : `${config.siteUrl}${u.startsWith('/') ? '' : '/'}${u}`);

/** Breadcrumb JSON-LD helper: crumbs = [['Home','/'], ['Properties','/listings'], ...] */
export function breadcrumbLd(crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${config.siteUrl}${path}` })),
  };
}

/**
 * Writes the tags into <head>, replacing everything marked data-rh: the defaults in index.html,
 * the property tags from middleware.js, or the previous page's. React 19 would only add its own
 * tags next to those, leaving two titles, descriptions and canonical links.
 */
function useHead(title, tags) {
  const key = JSON.stringify(tags);
  useEffect(() => {
    document.title = title;
    document.head.querySelectorAll('[data-rh]').forEach((el) => el.remove());
    const added = JSON.parse(key).map(([name, attrs, text]) => {
      const el = document.createElement(name);
      Object.entries({ ...attrs, 'data-rh': 'true' }).forEach(([k, v]) => el.setAttribute(k, v));
      if (text) el.textContent = text;
      return document.head.appendChild(el);
    });
    return () => added.forEach((el) => el.remove());
  }, [title, key]);
}

/**
 * Per-page SEO: title, description, canonical, Open Graph / Twitter cards and JSON-LD.
 * @param {string}   title       page title (without the brand)
 * @param {string}   description up to ~160 characters
 * @param {string}   path        canonical path, e.g. "/listings?type=Land"
 * @param {string}   image       absolute or site-relative image URL (1200×630 ideal)
 * @param {object|object[]} jsonLd structured data
 */
export default function Seo({ title, description, keywords, image, path = '/', type = 'website', jsonLd, noindex }) {
  const fullTitle = title ? `${title} | Ray Realty` : 'Ray Realty — Land & Property for Sale in Sri Lanka';
  const desc = (description || DEFAULT_DESC).replace(/\s+/g, ' ').trim().slice(0, 160);
  const url = `${config.siteUrl}${path}`;
  const img = abs(image);
  const logoUrl = `${config.siteUrl}/logo.png`;
  const ld = Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : [];
  useHead(fullTitle, [
    ['meta', { name: 'description', content: desc }],
    ...(keywords ? [['meta', { name: 'keywords', content: keywords }]] : []),
    ['meta', { name: 'robots', content: noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1' }],
    ['link', { rel: 'canonical', href: url }],
    ['meta', { property: 'og:site_name', content: 'Ray Realty' }],
    ['meta', { property: 'og:type', content: type }],
    ['meta', { property: 'og:locale', content: 'en_LK' }],
    ['meta', { property: 'og:logo', content: logoUrl }],
    ['meta', { property: 'og:title', content: fullTitle }],
    ['meta', { property: 'og:description', content: desc }],
    ['meta', { property: 'og:url', content: url }],
    ['meta', { property: 'og:image', content: img }],
    ['meta', { property: 'og:image:alt', content: fullTitle }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: fullTitle }],
    ['meta', { name: 'twitter:description', content: desc }],
    ['meta', { name: 'twitter:image', content: img }],
    ['meta', { name: 'twitter:image:alt', content: fullTitle }],
    ...ld.map((obj) => ['script', { type: 'application/ld+json' }, JSON.stringify(obj)]),
  ]);
  return null;
}
