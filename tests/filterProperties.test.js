import { describe, expect, it } from 'vitest';
import { filterProperties } from '../src/hooks/useProperties';

const item = (refId, o = {}) => ({
  refId, title: `Listing ${refId}`, city: 'Kandy', district: 'Kandy', address: '1 Hill Road', propertyType: 'Land',
  landUse: 'Residential', status: 'available', priceTotal: 10e6, extentPerches: 20, createdAt: '2026-01-01', ...o,
});

const items = [
  item('A', { createdAt: '2026-03-01' }),
  item('B', { district: 'Galle', city: 'Hikkaduwa', propertyType: 'House', landUse: 'Beachfront', priceTotal: 50e6, extentPerches: 40, createdAt: '2026-02-01' }),
  item('C', { priceTotal: null, extentPerches: null, status: 'reserved', createdAt: '2026-05-01' }),
  item('D', { status: 'sold', priceTotal: 1e6, extentPerches: 500, createdAt: '2026-06-01' }),
  item('E', { priceTotal: 25e6, extentPerches: 160, features: ['Swimming Pool'], nearby: [{ place: 'Royal College' }], zone: 'Tourist Zone', createdAt: '2026-04-01' }),
];
const ids = (f) => filterProperties(items, f).map((p) => p.refId);
const set = (f) => ids(f).sort();

describe('filters', () => {
  it('returns everything when no filter is set', () => expect(set({})).toEqual(['A', 'B', 'C', 'D', 'E']));
  it('by district, type and land use', () => {
    expect(ids({ district: 'Galle' })).toEqual(['B']);
    expect(ids({ type: 'House' })).toEqual(['B']);
    expect(ids({ landUse: 'Beachfront' })).toEqual(['B']);
  });
  it('by availability', () => expect(set({ status: 'available' })).toEqual(['A', 'B', 'E']));
  it('by price, bounds included, hiding listings without a price', () => {
    expect(set({ minPrice: 10e6 })).toEqual(['A', 'B', 'E']);
    expect(set({ maxPrice: 10e6 })).toEqual(['A', 'D']);
    expect(ids({ minPrice: 20e6, maxPrice: 30e6 })).toEqual(['E']);
    expect(set({ minPrice: 0 })).toEqual(['A', 'B', 'D', 'E']);
  });
  it('by size, bounds included, hiding listings without a size', () => {
    expect(set({ minSize: 40 })).toEqual(['B', 'D', 'E']);
    expect(set({ maxSize: 40 })).toEqual(['A', 'B']);
    expect(ids({ minSize: 160, maxSize: 160 })).toEqual(['E']);
  });
  it('by search words, all of which must match, ignoring case', () => {
    expect(ids({ q: '  HIKKADUWA house ' })).toEqual(['B']);
    expect(ids({ q: 'hikkaduwa villa' })).toEqual([]);
    for (const q of ['swimming pool', 'royal college', 'tourist zone']) expect(ids({ q })).toEqual(['E']);
  });
  it('combines filters', () => expect(ids({ district: 'Kandy', status: 'available', maxPrice: 20e6 })).toEqual(['A']));
});

describe('sorting (sold listings always last)', () => {
  it('newest first by default', () => expect(ids({})).toEqual(['C', 'E', 'A', 'B', 'D']));
  it('cheapest first, unpriced after priced', () => expect(ids({ sort: 'price-asc' })).toEqual(['A', 'E', 'B', 'C', 'D']));
  it('dearest first, unpriced after priced', () => expect(ids({ sort: 'price-desc' })).toEqual(['B', 'E', 'A', 'C', 'D']));
  it('largest first, unsized after sized', () => expect(ids({ sort: 'size-desc' })).toEqual(['E', 'B', 'A', 'C', 'D']));
  it('does not reorder the input list', () => {
    filterProperties(items, { sort: 'price-asc' });
    expect(items.map((p) => p.refId)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });
});
