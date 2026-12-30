#!/usr/bin/env node
/**
 * Downloads (optional --fetch) & parses the official Congregation of the Mission
 * Google My Maps KML/KMZ export into src/data/globalPresence.json.
 *
 * Source KML URL:
 *   https://www.google.com/maps/d/kml?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&forcekml=1
 *
 * Usage:
 *   node scripts/parse-kml-presence.mjs [--fetch] [--input=.tmp/cm_global_map.kml] [--output=src/data/globalPresence.json]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GLOBAL_PRESENCE_KML_URL,
  buildGlobalPresencePayload,
  extractKmlTextFromBuffer,
  parseKmlText,
} from './lib/global-presence-kml.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const idx = a.indexOf('=');
    if (idx === -1) return [a.replace(/^--/, ''), 'true'];
    return [a.slice(0, idx).replace(/^--/, ''), a.slice(idx + 1)];
  })
);

const INPUT_PATH = path.resolve(ROOT, args.input ?? '.tmp/cm_global_map.kml');
const OUTPUT_PATH = path.resolve(ROOT, args.output ?? 'src/data/globalPresence.json');
const SHOULD_FETCH = args.fetch === 'true';

async function main() {
  let buf;
  if (SHOULD_FETCH) {
    await fs.mkdir(path.dirname(INPUT_PATH), { recursive: true });
    const res = await fetch(GLOBAL_PRESENCE_KML_URL);
    if (!res.ok) throw new Error(`Failed to download KML: HTTP ${res.status}`);
    buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(INPUT_PATH, buf);
  } else {
    buf = await fs.readFile(INPUT_PATH);
  }

  const { kmlText, isKmzZip } = extractKmlTextFromBuffer(buf);

  if (isKmzZip) {
    await fs.writeFile(INPUT_PATH, kmlText, 'utf8');
  }

  const { items, regionSummary } = parseKmlText(kmlText);
  const outputPayload = buildGlobalPresencePayload({
    regions: regionSummary,
    items,
  });

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(outputPayload, null, 2)}\n`, 'utf8');
  console.log(`Parsed ${items.length} placemarks across ${regionSummary.length} folders -> ${OUTPUT_PATH}`);
  for (const r of regionSummary) {
    console.log(`  - ${r.code} (${r.label}): ${r.count}`);
  }
  const missingCountry = items.filter((i) => !i.country || i.country === 'Global');
  const missingCoords = items.filter((i) => i.lat === null || i.lng === null);
  console.log(`Validation: missingCountry=${missingCountry.length}, missingCoords=${missingCoords.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
