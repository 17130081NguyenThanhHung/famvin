import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import globalPresence from './globalPresence.json';
import { UI_LABELS, type SupportedLang } from '../lib/i18n';
import {
  resolveSyncedPayload,
  syncGlobalPresence,
} from '../../scripts/sync-global-presence.mjs';

const EXPECTED_MAP_ID = '1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL';
const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const PUBLIC_JSON_PATH = path.resolve(process.cwd(), 'public/data/global-presence.json');
const SRC_JSON_PATH = path.resolve(process.cwd(), 'src/data/globalPresence.json');

test('public/data/global-presence.json matches unified schema and is strictly in sync with src/data/globalPresence.json', async () => {
  const [publicRaw, srcRaw] = await Promise.all([
    fs.readFile(PUBLIC_JSON_PATH, 'utf8'),
    fs.readFile(SRC_JSON_PATH, 'utf8'),
  ]);

  assert.equal(
    publicRaw,
    srcRaw,
    'public/data/global-presence.json and src/data/globalPresence.json must remain byte-for-byte identical'
  );

  const publicData = JSON.parse(publicRaw);
  assert.equal(publicData.mapId, EXPECTED_MAP_ID);
  assert.equal(globalPresence.mapId, EXPECTED_MAP_ID);

  assert.ok(typeof publicData.source === 'string' && publicData.source.trim().length > 0);
  assert.ok(typeof publicData.mapUrl === 'string' && publicData.mapUrl.includes(EXPECTED_MAP_ID));
  assert.ok(typeof publicData.kmlUrl === 'string' && publicData.kmlUrl.includes(EXPECTED_MAP_ID));

  assert.ok(
    typeof publicData.lastSyncedAt === 'string' &&
      ISO_UTC_RE.test(publicData.lastSyncedAt) &&
      !Number.isNaN(Date.parse(publicData.lastSyncedAt)),
    `lastSyncedAt must be a valid ISO UTC timestamp, got: ${String(publicData.lastSyncedAt)}`
  );

  assert.equal(publicData.totalCount, publicData.items.length);
  assert.deepEqual(publicData.regions, globalPresence.regions);
  assert.deepEqual(publicData.items, globalPresence.items);
});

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

test('every globalPresence item has unique id, valid lat/lng coordinates, country, and valid email/website formats', () => {
  const seenIds = new Set<string>();
  let emailCount = 0;
  let websiteCount = 0;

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
    assert.ok(typeof item.description === 'string', `Description must be a string for ${item.id}`);

    assert.ok(
      typeof item.lat === 'number' && Number.isFinite(item.lat) && item.lat >= -90 && item.lat <= 90,
      `Invalid latitude (${String(item.lat)}) for ${item.id}`
    );
    assert.ok(
      typeof item.lng === 'number' && Number.isFinite(item.lng) && item.lng >= -180 && item.lng <= 180,
      `Invalid longitude (${String(item.lng)}) for ${item.id}`
    );

    if ('email' in item && item.email !== undefined) {
      assert.ok(
        typeof item.email === 'string' && EMAIL_RE.test(item.email),
        `Invalid email format (${String(item.email)}) for ${item.id}`
      );
      emailCount += 1;
    }

    if ('website' in item && item.website !== undefined) {
      assert.ok(
        typeof item.website === 'string' && /^https?:\/\//i.test(item.website),
        `Website must start with http:// or https:// (${String(item.website)}) for ${item.id}`
      );
      assert.doesNotThrow(() => new URL(item.website), `Malformed website URL (${item.website}) for ${item.id}`);
      websiteCount += 1;
    }
  }

  assert.ok(emailCount > 0, 'Expected at least one global presence entry with an email');
  assert.ok(websiteCount > 0, 'Expected at least one global presence entry with a website');

  const vietnam = globalPresence.items.find((item) => item.name === 'Province of Vietnam');
  assert.ok(vietnam, 'Expected Province of Vietnam to be included');
  assert.equal(vietnam.regionCode, 'APVC');
  assert.equal(vietnam.country, 'Vietnam');
});

test('smart diff guard preserves lastSyncedAt when regions and items are unchanged and updates on change or --force-timestamp', async () => {
  const previousTimestamp = '2026-01-15T03:00:00.000Z';
  const nextTimestamp = '2026-02-01T03:00:00.000Z';

  const existingPayload = {
    ...globalPresence,
    lastSyncedAt: previousTimestamp,
  };

  // 1. Identical regions & items -> preserve previous lastSyncedAt
  const unchanged = resolveSyncedPayload({
    existingPublicPayload: existingPayload,
    regions: globalPresence.regions,
    items: globalPresence.items,
    forceTimestamp: false,
    nowIso: nextTimestamp,
  });
  assert.equal(unchanged.dataChanged, false);
  assert.equal(unchanged.timestampPreserved, true);
  assert.equal(unchanged.payload.lastSyncedAt, previousTimestamp);

  // 2. Identical data with forceTimestamp -> update lastSyncedAt
  const forced = resolveSyncedPayload({
    existingPublicPayload: existingPayload,
    regions: globalPresence.regions,
    items: globalPresence.items,
    forceTimestamp: true,
    nowIso: nextTimestamp,
  });
  assert.equal(forced.dataChanged, false);
  assert.equal(forced.timestampPreserved, false);
  assert.equal(forced.payload.lastSyncedAt, nextTimestamp);

  // 3. Modified item -> dataChanged=true and update lastSyncedAt
  const mutatedItems = globalPresence.items.map((item, idx) =>
    idx === 0 ? { ...item, description: `${item.description}\nUpdated address` } : item
  );
  const changed = resolveSyncedPayload({
    existingPublicPayload: existingPayload,
    regions: globalPresence.regions,
    items: mutatedItems,
    forceTimestamp: false,
    nowIso: nextTimestamp,
  });
  assert.equal(changed.dataChanged, true);
  assert.equal(changed.timestampPreserved, false);
  assert.equal(changed.payload.lastSyncedAt, nextTimestamp);

  // 4. End-to-end offline KML sync test in a temp directory verifying no-op rewrite guard
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cm-global-presence-'));
  try {
    const sampleKmlPath = path.join(tmpDir, 'sample.kml');
    const tmpPublicPath = path.join(tmpDir, 'public-global-presence.json');
    const tmpSrcPath = path.join(tmpDir, 'src-globalPresence.json');

    const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Folder>
      <name>General Curia</name>
      <Placemark>
        <name>Congregazione della Missione</name>
        <description><![CDATA[Via dei Capasso, 30<br>Roma<br>curia@cmglobal.org<br>www.cmglobal.org]]></description>
        <Point><coordinates>12.425937,41.883977,0</coordinates></Point>
      </Placemark>
    </Folder>
  </Document>
</kml>`;
    await fs.writeFile(sampleKmlPath, sampleKml, 'utf8');

    const firstRun = await syncGlobalPresence({
      inputPath: sampleKmlPath,
      publicOutputPath: tmpPublicPath,
      srcOutputPath: tmpSrcPath,
      nowIso: previousTimestamp,
    });
    assert.equal(firstRun.sourceMode, 'offline-input');
    assert.equal(firstRun.dataChanged, true);
    assert.equal(firstRun.wrotePublic, true);
    assert.equal(firstRun.wroteSrc, true);
    assert.equal(firstRun.payload.lastSyncedAt, previousTimestamp);

    const secondRun = await syncGlobalPresence({
      inputPath: sampleKmlPath,
      publicOutputPath: tmpPublicPath,
      srcOutputPath: tmpSrcPath,
      nowIso: nextTimestamp,
    });
    assert.equal(secondRun.dataChanged, false);
    assert.equal(secondRun.timestampPreserved, true);
    assert.equal(secondRun.wrotePublic, false);
    assert.equal(secondRun.wroteSrc, false);
    assert.equal(secondRun.payload.lastSyncedAt, previousTimestamp);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('UI_LABELS has 5-language parity for provAutoSyncNote (vi | en | fr | es | it)', () => {
  const expectedLabels: Record<SupportedLang, string> = {
    vi: 'Dữ liệu đồng bộ tự động từ bản đồ trung ương',
    en: 'Data automatically synced from the central map',
    fr: 'Données synchronisées automatiquement depuis la carte centrale',
    es: 'Datos sincronizados automáticamente desde el mapa central',
    it: 'Dati sincronizzati automaticamente dalla mappa centrale',
  };

  for (const [lang, expected] of Object.entries(expectedLabels) as [SupportedLang, string][]) {
    assert.equal(
      UI_LABELS[lang].provAutoSyncNote,
      expected,
      `Missing or mismatched provAutoSyncNote for language "${lang}"`
    );
  }
});
