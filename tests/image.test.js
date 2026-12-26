import { describe, expect, it } from 'vitest';
import { cld, cldSrcSet } from '../src/lib/image';

const base = 'https://res.cloudinary.com/demo/image/upload';
const url = `${base}/v123/rayreality/properties/rr-0001-01.jpg`;
const sized = (w) => `${base}/f_auto,q_auto,c_limit,w_${w}/v123/rayreality/properties/rr-0001-01.jpg`;

describe('cld', () => {
  it('inserts the delivery transformation', () => {
    expect(cld(url, 800)).toBe(sized(800));
    expect(cld(url)).toBe(sized(1200));
  });
  it('clamps and rounds the width', () => {
    expect(cld(url, 10)).toBe(sized(64));
    expect(cld(url, 99999)).toBe(sized(2400));
    expect(cld(url, 800.6)).toBe(sized(801));
  });
  it('does not transform an already transformed URL again', () => {
    expect(cld(sized(800), 1600)).toBe(sized(800));
  });
  it('leaves other URLs alone', () => {
    for (const u of ['https://example.com/a.jpg', 'data:image/png;base64,AAAA', '', null, undefined]) expect(cld(u, 800)).toBe(u);
  });
});

describe('cldSrcSet', () => {
  it('lists one candidate per width', () => {
    expect(cldSrcSet(url, [480, 800])).toBe(`${sized(480)} 480w, ${sized(800)} 800w`);
    expect(cldSrcSet(url).split(', ')).toHaveLength(4);
  });
  it('is omitted for non-Cloudinary images', () => {
    expect(cldSrcSet('https://example.com/a.jpg')).toBeUndefined();
    expect(cldSrcSet(null)).toBeUndefined();
  });
});
