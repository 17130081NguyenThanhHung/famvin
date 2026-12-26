import test from 'node:test';
import assert from 'node:assert/strict';
import globalPresence from './globalPresence.json';

test('globalPresence.json contains all 67 official locations across 8 regions', () => {
  assert.equal(globalPresence.totalCount, 67);
  assert.equal(globalPresence.items.length, 67);
  assert.equal(globalPresence.regions.length, 8);

  const expectedRegionCounts: Record<string, number> = {
    CURIA: 2,
    MISSIONS: 13,
    COVIAM: 7,
    CLAPVI: 13,
    NCV: 3,
    APVC: 7,
    CEVIM: 13,
    REGIONS: 9,
  };

  const regionSum = globalPresence.regions.reduce((sum, region) => sum + region.count, 0);
  assert.equal(regionSum, 67);

  for (const region of globalPresence.regions) {
    assert.equal(
      region.count,
      expectedRegionCounts[region.code],
      `Unexpected declared count for region ${region.code}`
    );
    const actualCount = globalPresence.items.filter((item) => item.regionCode === region.code).length;
    assert.equal(
      actualCount,
      region.count,
      `Mismatch between region.count and items for region ${region.code}`
    );
  }
});

test('every globalPresence item has unique id, valid lat/lng coordinates, and non-empty country', () => {
  const seenIds = new Set<string>();

  for (const item of globalPresence.items) {
    assert.ok(typeof item.id === 'string' && item.id.trim().length > 0, 'Missing item id');
    assert.ok(!seenIds.has(item.id), `Duplicate item id: ${item.id}`);
    seenIds.add(item.id);

    assert.ok(typeof item.name === 'string' && item.name.trim().length > 0, `Missing name for ${item.id}`);
    assert.ok(typeof item.region === 'string' && item.region.trim().length > 0, `Missing region for ${item.id}`);
    assert.ok(
      typeof item.regionCode === 'string' && item.regionCode.trim().length > 0,
      `Missing regionCode for ${item.id}`
    );
    assert.ok(
      typeof item.regionFullName === 'string' && item.regionFullName.trim().length > 0,
      `Missing regionFullName for ${item.id}`
    );
    assert.ok(
      typeof item.country === 'string' && item.country.trim().length > 0,
      `Missing country for ${item.id}`
    );

    assert.ok(
      typeof item.lat === 'number' && Number.isFinite(item.lat) && item.lat >= -90 && item.lat <= 90,
      `Invalid latitude (${String(item.lat)}) for ${item.id}`
    );
    assert.ok(
      typeof item.lng === 'number' && Number.isFinite(item.lng) && item.lng >= -180 && item.lng <= 180,
      `Invalid longitude (${String(item.lng)}) for ${item.id}`
    );
  }

  const vietnam = globalPresence.items.find((item) => item.name === 'Province of Vietnam');
  assert.ok(vietnam, 'Expected Province of Vietnam to be included');
  assert.equal(vietnam.regionCode, 'APVC');
  assert.equal(vietnam.country, 'Vietnam');
});
