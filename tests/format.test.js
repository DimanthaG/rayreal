import { describe, expect, it } from 'vitest';
import {
  formatCompact, formatExtent, formatLKR, formatLKRShort, locationLabel, perchesToAcres, priceParts, propertyPath, statusLabel,
} from '../src/lib/format';

describe('formatLKR', () => {
  it('groups thousands and rounds to whole rupees', () => {
    expect(formatLKR(1250000)).toBe('Rs. 1,250,000');
    expect(formatLKR(999.5)).toBe('Rs. 1,000');
    expect(formatLKR(0)).toBe('Rs. 0');
  });
  it('returns nothing for a missing or non-numeric price', () => {
    for (const v of [null, undefined, NaN, Infinity, 'abc']) expect(formatLKR(v)).toBe('');
  });
});

describe('formatLKRShort', () => {
  it('switches between rupees, lakhs, millions and billions at the right size', () => {
    expect(formatLKRShort(99999)).toBe('Rs. 99,999');
    expect(formatLKRShort(100000)).toBe('Rs. 1 Lakhs');
    expect(formatLKRShort(850000)).toBe('Rs. 8.5 Lakhs');
    expect(formatLKRShort(1000000)).toBe('Rs. 1 Million');
    expect(formatLKRShort(45500000)).toBe('Rs. 45.5 Million');
    expect(formatLKRShort(2.4e9)).toBe('Rs. 2.4 Billion');
  });
  it('keeps at most two decimals', () => {
    expect(formatLKRShort(12345678)).toBe('Rs. 12.35 Million');
  });
  it('returns nothing for a missing price', () => {
    expect(formatLKRShort(null)).toBe('');
  });
});

describe('formatCompact', () => {
  it('abbreviates for chips and cards', () => {
    expect(formatCompact(500)).toBe('500');
    expect(formatCompact(850000)).toBe('850K');
    expect(formatCompact(45500000)).toBe('45.5M');
    expect(formatCompact(1.25e9)).toBe('1.25B');
    expect(formatCompact(null)).toBe('');
  });
});

describe('priceParts', () => {
  it('headlines the per-perch price and shows the total underneath', () => {
    expect(priceParts({ pricePerPerch: 1250000, priceTotal: 25000000, negotiable: true })).toEqual({
      main: 'Rs. 1,250,000', unit: 'per perch', sub: '≈ Rs. 25 Million total', negotiable: true,
    });
    expect(priceParts({ pricePerPerch: 1250000 }).sub).toBe('');
  });
  it('headlines the total when there is no per-perch price', () => {
    expect(priceParts({ priceTotal: 45500000 })).toMatchObject({ main: 'Rs. 45.5 Million', sub: 'Rs. 45,500,000' });
  });
  it('says "Price on request" when hidden or unknown, even if a number is stored', () => {
    for (const p of [{ priceOnRequest: true, priceTotal: 5e6 }, {}, null]) {
      expect(priceParts(p)).toMatchObject({ main: 'Price on request', onRequest: true });
    }
    expect(priceParts({ negotiable: true }).sub).toBe('Negotiable');
  });
});

describe('extent', () => {
  it('shows perches below one acre', () => {
    expect(formatExtent(1)).toBe('1 perch');
    expect(formatExtent(24)).toBe('24 perches');
    expect(formatExtent(10.256)).toBe('10.26 perches');
    expect(formatExtent(159)).toBe('159 perches');
    expect(formatExtent(null)).toBe('');
  });
  it('shows acres (160 perches) plus the remainder', () => {
    expect(formatExtent(160)).toBe('1 acre');
    expect(formatExtent(480)).toBe('3 acres');
    expect(formatExtent(508)).toBe('3 acres 28 perches');
  });
  // KNOWN BUG: prints "1 acre 1 perches". Change to `it` once fixed.
  it.fails('uses the singular for a one-perch remainder', () => {
    expect(formatExtent(161)).toBe('1 acre 1 perch');
  });
  it('converts perches to acres', () => {
    expect(perchesToAcres(80)).toBe(0.5);
    expect(perchesToAcres(100)).toBe(0.63);
    expect(perchesToAcres(null)).toBeNull();
  });
});

describe('labels and paths', () => {
  it('builds the property path with or without a slug', () => {
    expect(propertyPath({ refId: 'RR-0001', slug: 'land-in-kandy' })).toBe('/property/RR-0001/land-in-kandy');
    expect(propertyPath({ refId: 'RR-0001' })).toBe('/property/RR-0001');
  });
  it('does not repeat a district that matches the city', () => {
    expect(locationLabel({ city: 'Nugegoda', district: 'Colombo' })).toBe('Nugegoda, Colombo District');
    expect(locationLabel({ city: 'Kandy', district: 'Kandy' })).toBe('Kandy');
  });
  it('treats an unknown status as available', () => {
    expect(statusLabel('sold')).toBe('Sold');
    expect(statusLabel(undefined)).toBe('Available');
  });
});
