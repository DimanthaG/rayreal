import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanTitle, injectMeta, priceText, shareImage } from '../middleware';
import { cleanTitle as appCleanTitle } from '../src/lib/format';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const pageUrl = 'https://www.rayrealtysl.com/property/RR-0042/land';
const listing = {
  title: 'Prime land in Nugegoda', city: 'Nugegoda', district: 'Colombo', propertyType: 'Land', extentPerches: 20,
  pricePerPerch: 1250000, description: 'Flat block.\n\nClear deeds.',
  images: [{ url: 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg' }],
};

/** Every <meta>/<link rel=canonical> value in the page, keyed by name / property / "canonical". */
function tags(page) {
  const found = {};
  for (const [tag] of page.matchAll(/<(?:meta|link)\b[^>]*>/g)) {
    const key = tag.match(/\b(?:name|property)="([^"]+)"/)?.[1] ?? (tag.includes('rel="canonical"') ? 'canonical' : null);
    if (key) (found[key] ||= []).push(tag.match(/\b(?:content|href)="([^"]*)"/)?.[1]);
  }
  return found;
}

describe('priceText', () => {
  it('prefers per-perch, then total, else on request', () => {
    expect(priceText({ pricePerPerch: 1250000, priceTotal: 25e6 })).toBe('Rs. 1,250,000 per perch');
    expect(priceText({ priceTotal: 45500000 })).toBe('Rs. 45.5 Million');
    expect(priceText({ priceTotal: 850000 })).toBe('Rs. 850,000');
    expect(priceText({})).toBe('Price on request');
    expect(priceText({ priceOnRequest: true, priceTotal: 5e6 })).toBe('Price on request');
  });
});

describe('shareImage', () => {
  it('crops Cloudinary photos to 1200×630', () => {
    expect(shareImage('https://res.cloudinary.com/demo/image/upload/v1/a.jpg'))
      .toBe('https://res.cloudinary.com/demo/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/v1/a.jpg');
  });
  it('keeps other URLs and falls back to the site image', () => {
    expect(shareImage('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(shareImage(undefined)).toBe('https://www.rayrealtysl.com/og-image.jpg');
  });
});

describe('injectMeta on the real index.html', () => {
  const out = injectMeta(html, listing, pageUrl);
  const meta = tags(out);
  const title = 'Prime land in Nugegoda — Rs. 1,250,000 per perch | Ray Realty';

  it('writes the listing into the head', () => {
    expect(out).toContain(`<title>${title}</title>`);
    expect(meta['og:title']).toEqual([title]);
    expect(meta['twitter:title']).toEqual([title]);
    expect(meta.description).toEqual(['Land for sale in Nugegoda, Colombo District. 20 perches · Flat block. Clear deeds.']);
    expect(meta.canonical).toEqual([pageUrl]);
    expect(meta['og:url']).toEqual([pageUrl]);
    expect(meta['og:image']).toEqual([shareImage(listing.images[0].url)]);
  });
  it('replaces the defaults without leaving duplicates', () => {
    expect(Object.entries(meta).filter(([, v]) => v.length > 1)).toEqual([]);
    expect(out.match(/<title>/g)).toHaveLength(1);
  });
  it('keeps the defaults it does not replace', () => {
    for (const k of ['viewport', 'keywords', 'robots', 'og:site_name', 'og:locale', 'twitter:card']) expect(meta[k]).toHaveLength(1);
    expect(out).toContain('"@type": "RealEstateAgent"');
    expect(out).toContain('<div id="root"></div>');
  });
  it('escapes listing text so it cannot break out of the markup', () => {
    const evil = `x"'></title></head><script>alert(1)</script>`;
    const page = injectMeta(html, { title: evil, description: evil, city: evil }, `${pageUrl}"><script>`);
    expect(page).not.toContain('<script>alert(1)');
    expect(page).not.toContain('"><script>');
    expect(page.match(/<\/head>/g)).toHaveLength(1);
    expect(page).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
  it('keeps the description to 160 characters', () => {
    expect(tags(injectMeta(html, { ...listing, description: 'a'.repeat(500) }, pageUrl)).description[0]).toHaveLength(160);
  });
  it('keeps dollar signs as written', () => {
    const text = "US$$ $& $` $' $1";
    const page = injectMeta(html, { ...listing, title: text, description: text }, pageUrl);
    expect(tags(page).description[0]).toContain('US$$ $&amp; $` $&#39; $1');
    expect(page).toContain('<title>US$$ $&amp; $` $&#39; $1 —');
    expect(page.match(/<\/head>/g)).toHaveLength(1);
  });
  it('keeps a Sinhala title', () => {
    expect(injectMeta(html, { ...listing, title: 'නුගේගොඩ ඉඩම' }, pageUrl)).toContain('<title>නුගේගොඩ ඉඩම —');
  });
  it('strips leading emoji from a Tamil title', () => {
    expect(injectMeta(html, { ...listing, title: '🏡 காணி' }, pageUrl)).toContain('<title>காணி —');
  });
});

describe('cleanTitle', () => {
  it('matches the app copy in src/lib/format.js', () => {
    const titles = [undefined, '', '🏡✨', '🏡 Land', '⭐️ Land', '1️⃣ Land', '🇱🇰 - Land', '  _Land', '“Sea view”', "'A'", '#1', '[New]', '(Urgent)', '🏡 නුගේගොඩ ඉඩම', '📍காணி', '\u200d\u0dcaඉඩම'];
    for (const t of titles) expect(cleanTitle(t)).toBe(appCleanTitle(t));
  });
});
