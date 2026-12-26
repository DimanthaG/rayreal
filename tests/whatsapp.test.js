import { describe, expect, it } from 'vitest';
import { inquiryMessage, telLink, toIntl, whatsappLink } from '../src/lib/whatsapp';

const listing = {
  refId: 'RR-0042', slug: 'land-in-nugegoda', title: 'Land & house "Corner"', city: 'Nugegoda', district: 'Colombo',
  pricePerPerch: 1250000, priceTotal: 25000000,
};

describe('toIntl', () => {
  it.each(['0777727527', '077 772 7527', '077-772-7527', '+94 77 772 7527', '94777727527', '777727527'])(
    'normalises %s to 94777727527',
    (n) => expect(toIntl(n)).toBe('94777727527'),
  );
  it('falls back to the office number when there are no digits', () => {
    for (const n of ['', null, undefined, 'call us']) expect(toIntl(n)).toBe('94777727527');
  });
  it('handles the 00 international prefix', () => {
    expect(toIntl('0094 77 772 7527')).toBe('94777727527');
    expect(toIntl('0094 (0)77 772 7527')).toBe('94777727527');
  });
  it('handles the "+94 (0)77" way of writing a number', () => {
    expect(toIntl('+94 (0)77 772 7527')).toBe('94777727527');
  });
  it('only drops a 0 after 94 when the length shows it is a trunk zero', () => {
    expect(toIntl('94077772')).toBe('94077772');
    expect(toIntl('940771234')).toBe('94940771234'); // a 9-digit local number that happens to start 940
  });
  it.each([
    ['+1 415 555 2671', '14155552671'],
    ['+44 7911 123456', '447911123456'],
    ['0044 7911 123456', '447911123456'],
    ['+61 412 345 678', '61412345678'],
  ])('leaves the foreign number %s alone', (n, out) => expect(toIntl(n)).toBe(out));
});

describe('inquiry link', () => {
  it('tells the agent which property, where, how much and the page URL', () => {
    expect(inquiryMessage(listing).split('\n')).toEqual(expect.arrayContaining([
      '🏡 Land & house "Corner"',
      '📍 Nugegoda, Colombo District',
      '💰 Rs. 1,250,000 per perch',
      '🔖 Ref: RR-0042',
      '🔗 https://www.rayrealtysl.com/property/RR-0042/land-in-nugegoda',
    ]));
  });
  it('survives URL encoding, including & and newlines', () => {
    const url = new URL(whatsappLink(listing));
    expect(url.origin + url.pathname).toBe('https://wa.me/94777727527');
    expect(url.searchParams.get('text')).toBe(inquiryMessage(listing));
  });
  it('prefers an explicit number, then the listing number, then the office', () => {
    const own = { ...listing, whatsapp: '071 111 2222' };
    expect(new URL(whatsappLink(own, '072 333 4444')).pathname).toBe('/94723334444');
    expect(new URL(whatsappLink(own)).pathname).toBe('/94711112222');
    expect(new URL(whatsappLink(listing)).pathname).toBe('/94777727527');
  });
  it('sends a general greeting when there is no property', () => {
    expect(new URL(whatsappLink(null)).searchParams.get('text')).toContain('about your properties');
  });
  it('builds tel: links in international form', () => {
    expect(telLink('011 281 3808')).toBe('tel:+94112813808');
  });
});
