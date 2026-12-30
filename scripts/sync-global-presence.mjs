#!/usr/bin/env node
/**
 * Official Google My Maps KML auto-sync pipeline for Global Presence (/di-san/hien-dien-toan-cau).
 *
 * - Zero external npm dependencies (uses Node 20+ native fetch() + node:zlib KMZ zip fallback).
 * - Writes unified JSON schema to BOTH:
 *     - public/data/global-presence.json
 *     - src/data/globalPresence.json
 * - Smart diff guard: preserves existing lastSyncedAt when regions & items are unchanged
 *   (unless --force-timestamp is passed) so weekly GitHub Actions runs never produce empty commits.
 *
 * Usage:
 *   node scripts/sync-global-presence.mjs
 *   node scripts/sync-global-presence.mjs --input <path>
 *   node scripts/sync-global-presence.mjs --input=<path>
 *   node scripts/sync-global-presence.mjs --force-timestamp
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GLOBAL_PRESENCE_KML_URL,
  GLOBAL_PRESENCE_MAP_ID,
  GLOBAL_PRESENCE_MAP_URL,
  GLOBAL_PRESENCE_SOURCE,
  buildGlobalPresencePayload,
  extractKmlTextFromBuffer,
  hasPresenceDataChanged,
  isValidIsoUtcTimestamp,
  parseKmlText,
} from './lib/global-presence-kml.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const DEFAULT_PUBLIC_OUTPUT = path.resolve(ROOT, 'public/data/global-presence.json');
export const DEFAULT_SRC_OUTPUT = path.resolve(ROOT, 'src/data/globalPresence.json');

export function parseCliArgs(argv = process.argv.slice(2)) {
  let inputPath = null;
  let forceTimestamp = false;
  let publicOutputPath = DEFAULT_PUBLIC_OUTPUT;
  let srcOutputPath = DEFAULT_SRC_OUTPUT;
  let kmlUrl = GLOBAL_PRESENCE_KML_URL;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--force-timestamp') {
      forceTimestamp = true;
    } else if (arg === '--input' && argv[i + 1]) {
      inputPath = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--input=')) {
      inputPath = path.resolve(ROOT, arg.slice('--input='.length));
    } else if (arg === '--public-output' && argv[i + 1]) {
      publicOutputPath = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--public-output=')) {
      publicOutputPath = path.resolve(ROOT, arg.slice('--public-output='.length));
    } else if (arg === '--src-output' && argv[i + 1]) {
      srcOutputPath = path.resolve(ROOT, argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--src-output=')) {
      srcOutputPath = path.resolve(ROOT, arg.slice('--src-output='.length));
    } else if (arg === '--kml-url' && argv[i + 1]) {
      kmlUrl = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--kml-url=')) {
      kmlUrl = arg.slice('--kml-url='.length);
    }
  }

  return { inputPath, forceTimestamp, publicOutputPath, srcOutputPath, kmlUrl };
}

async function readJsonFileSafe(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return { raw, data: JSON.parse(raw) };
  } catch {
    return { raw: null, data: null };
  }
}

/**
 * Resolves the next payload applying the smart diff guard:
 * - Compares `regions` and `items` against `existingPublicPayload` (ignoring `lastSyncedAt`).
 * - When `regions` and `items` are identical (and `--force-timestamp` is false), preserves the
 *   existing valid ISO UTC `lastSyncedAt` so weekly cron syncs do not create empty timestamp-only commits.
 */
export function resolveSyncedPayload({
  existingPublicPayload,
  regions,
  items,
  forceTimestamp = false,
  nowIso = new Date().toISOString(),
  kmlUrl = GLOBAL_PRESENCE_KML_URL,
}) {
  const dataChanged = hasPresenceDataChanged(existingPublicPayload, regions, items);
  const canReuseTimestamp =
    !forceTimestamp &&
    !dataChanged &&
    existingPublicPayload &&
    isValidIsoUtcTimestamp(existingPublicPayload.lastSyncedAt);

  const lastSyncedAt = canReuseTimestamp ? existingPublicPayload.lastSyncedAt : nowIso;

  const payload = buildGlobalPresencePayload({
    source: GLOBAL_PRESENCE_SOURCE,
    mapId: GLOBAL_PRESENCE_MAP_ID,
    mapUrl: GLOBAL_PRESENCE_MAP_URL,
    kmlUrl,
    lastSyncedAt,
    regions,
    items,
  });

  return {
    payload,
    dataChanged,
    timestampPreserved: Boolean(canReuseTimestamp),
  };
}

export async function fetchKmlBuffer(kmlUrl = GLOBAL_PRESENCE_KML_URL, timeoutMs = 30000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(kmlUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'VincentianGlobalPresenceSync/1.0 (+https://cmglobal.org)',
        Accept: 'application/vnd.google-earth.kml+xml, application/vnd.google-earth.kmz, application/xml, text/xml, */*',
      },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch KML from ${kmlUrl}: HTTP ${res.status} ${res.statusText}`);
    }
    return Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {object} [options]
 * @param {string | null} [options.inputPath]
 * @param {boolean} [options.forceTimestamp]
 * @param {string} [options.publicOutputPath]
 * @param {string} [options.srcOutputPath]
 * @param {string} [options.kmlUrl]
 * @param {string} [options.nowIso]
 * @param {(url?: string, timeoutMs?: number) => Promise<Buffer>} [options.fetchImpl]
 */
export async function syncGlobalPresence({
  inputPath = null,
  forceTimestamp = false,
  publicOutputPath = DEFAULT_PUBLIC_OUTPUT,
  srcOutputPath = DEFAULT_SRC_OUTPUT,
  kmlUrl = GLOBAL_PRESENCE_KML_URL,
  nowIso = new Date().toISOString(),
  fetchImpl = fetchKmlBuffer,
} = {}) {
  const buf = inputPath ? await fs.readFile(inputPath) : await fetchImpl(kmlUrl);
  const { kmlText, isKmzZip } = extractKmlTextFromBuffer(buf);

  const { items, regionSummary } = parseKmlText(kmlText);
  if (regionSummary.length === 0 || items.length === 0) {
    throw new Error(
      `Parsed KML contained 0 folders or 0 placemarks (folders=${regionSummary.length}, items=${items.length}). Aborting write to protect existing data.`
    );
  }

  const [existingPublic, existingSrc] = await Promise.all([
    readJsonFileSafe(publicOutputPath),
    readJsonFileSafe(srcOutputPath),
  ]);

  const { payload, dataChanged, timestampPreserved } = resolveSyncedPayload({
    existingPublicPayload: existingPublic.data,
    regions: regionSummary,
    items,
    forceTimestamp,
    nowIso,
    kmlUrl,
  });

  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  const publicMatches = existingPublic.raw === serialized;
  const srcMatches = existingSrc.raw === serialized;

  let wrotePublic = false;
  let wroteSrc = false;

  if (!publicMatches) {
    await fs.mkdir(path.dirname(publicOutputPath), { recursive: true });
    await fs.writeFile(publicOutputPath, serialized, 'utf8');
    wrotePublic = true;
  }

  if (!srcMatches) {
    await fs.mkdir(path.dirname(srcOutputPath), { recursive: true });
    await fs.writeFile(srcOutputPath, serialized, 'utf8');
    wroteSrc = true;
  }

  return {
    sourceMode: inputPath ? 'offline-input' : 'live-fetch',
    isKmzZip,
    payload,
    dataChanged,
    timestampPreserved,
    wrotePublic,
    wroteSrc,
    publicOutputPath,
    srcOutputPath,
  };
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));
  const result = await syncGlobalPresence(options);
  const { payload, sourceMode, isKmzZip, dataChanged, timestampPreserved, wrotePublic, wroteSrc } =
    result;

  console.log(
    `[sync-global-presence] Source: ${sourceMode}${isKmzZip ? ' (KMZ extracted)' : ' (KML)'}`
  );
  console.log(
    `[sync-global-presence] Parsed ${payload.totalCount} placemarks across ${payload.regions.length} folders (mapId=${payload.mapId})`
  );
  for (const r of payload.regions) {
    console.log(`  - ${r.code} (${r.label}): ${r.count}`);
  }
  const missingCountry = payload.items.filter((i) => !i.country || i.country === 'Global');
  const missingCoords = payload.items.filter((i) => i.lat === null || i.lng === null);
  console.log(
    `[sync-global-presence] Validation: missingCountry=${missingCountry.length}, missingCoords=${missingCoords.length}`
  );
  console.log(
    `[sync-global-presence] Diff guard: dataChanged=${dataChanged}, timestampPreserved=${timestampPreserved}, lastSyncedAt=${payload.lastSyncedAt}`
  );
  console.log(
    `[sync-global-presence] Outputs: public=${wrotePublic ? 'updated' : 'unchanged'}, src=${wroteSrc ? 'updated' : 'unchanged'}`
  );
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  main().catch((err) => {
    console.error('[sync-global-presence] Error:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
