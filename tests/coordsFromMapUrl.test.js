import { describe, expect, it } from 'vitest';
import { coordsFromMapUrl } from '../src/components/MapEmbed';

describe('coordsFromMapUrl', () => {
  it.each([
    'https://www.google.com/maps/@6.8729,79.8997,17z',
    'https://maps.google.com/?q=6.8729,79.8997',
    'https://maps.google.com/?q=6.8729, 79.8997',
    'https://www.google.com/maps?hl=en&ll=6.8729,79.8997',
    'https://www.google.com/maps?query=6.8729,79.8997',
    'https://www.google.com/maps/place/X/data=!3m1!4b1!3d6.8729!4d79.8997',
  ])('reads %s', (url) => expect(coordsFromMapUrl(url)).toEqual({ lat: 6.8729, lng: 79.8997 }));

  it('returns null when there are no coordinates', () => {
    for (const u of ['', null, undefined, 'https://maps.app.goo.gl/abc123', 'https://maps.google.com/?q=Nugegoda']) {
      expect(coordsFromMapUrl(u)).toBeNull();
    }
  });
});
