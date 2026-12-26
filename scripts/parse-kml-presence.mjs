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
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_URL = 'https://www.google.com/maps/d/kml?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&forcekml=1';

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

/**
 * Minimal zero-dependency ZIP entry extractor for KMZ files (handles stored & deflate entries).
 */
function extractKmlFromKmzBuffer(buf) {
  let offset = 0;
  while (offset + 30 <= buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) break;
    const method = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const fileName = buf.slice(nameStart, nameStart + nameLen).toString('utf8');
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = dataStart + compSize;
    if (fileName.toLowerCase().endsWith('.kml')) {
      const payload = buf.slice(dataStart, dataEnd);
      if (method === 0) return payload.toString('utf8');
      if (method === 8) return zlib.inflateRawSync(payload).toString('utf8');
      throw new Error(`Unsupported KMZ compression method ${method} for ${fileName}`);
    }
    offset = dataEnd;
  }
  throw new Error('KMZ archive did not contain a .kml entry');
}

function decodeXmlEntities(str) {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function cleanDescription(rawHtml) {
  if (!rawHtml) return '';
  let s = decodeXmlEntities(rawHtml);
  // Strip embedded Google My Maps hosted <img> tags
  s = s.replace(/<img\b[^>]*>/gi, '');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(?:p|div|li|tr)>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeXmlEntities(s);
  // Fix common concatenated My Maps field labels
  s = s
    .replace(/\bAddress([A-Z0-9])/g, 'Address: $1')
    .replace(/\bDirección([A-Z0-9])/g, 'Dirección: $1')
    .replace(/\bIndirizzo([A-Za-z0-9])/g, 'Indirizzo: $1')
    .replace(/\bCodice postale([A-Z0-9])/g, 'Codice postale: $1')
    .replace(/\bPostal Code([A-Z0-9])/g, 'Postal Code: $1')
    .replace(/\bCity(B\.P\.)/g, '$1')
    .replace(/\bPhone Number(Tel)/g, '$1')
    .replace(/\bEmail([a-zA-Z])/g, 'Email: $1')
    .replace(/\bnno di Fondazione(\d{4})/g, 'Anno di Fondazione: $1');

  const lines = s
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);
  return lines.join('\n');
}

function normalizeName(raw) {
  return decodeXmlEntities(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\bPupua New Guinea\b/g, 'Papua New Guinea')
    .replace(/\bVice Province of Camerum\b/g, 'Vice-Province of Cameroon')
    .replace(/\bProvince of Philipppines\b/g, 'Province of Philippines')
    .replace(/\bProvine of Ireland\b/g, 'Province of Ireland')
    .replace(/\bProvina of Slovenia\b/g, 'Province of Slovenia')
    .replace(/\bRegiom of Tanzania - Mbing\b/g, 'Region of Tanzania - Mbinga')
    .replace(/\(Brazile\)/g, '(Brazil)')
    .trim();
}

function classifyRegion(folderName) {
  const f = folderName.trim();
  if (/General Curia/i.test(f)) return { region: 'General Curia', regionCode: 'CURIA' };
  if (/International Missions/i.test(f)) return { region: 'International Missions', regionCode: 'MISSIONS' };
  if (/COVIAM|Africa/i.test(f)) return { region: 'COVIAM', regionCode: 'COVIAM' };
  if (/CLAPVI|Latin American/i.test(f)) return { region: 'CLAPVI', regionCode: 'CLAPVI' };
  if (/NCV|United States/i.test(f)) return { region: 'NCV-USA', regionCode: 'NCV' };
  if (/APVC|Asian-Pacific/i.test(f)) return { region: 'APVC', regionCode: 'APVC' };
  if (/CEVIM|European/i.test(f)) return { region: 'CEVIM', regionCode: 'CEVIM' };
  if (/Regions belonging/i.test(f)) return { region: 'Regions belonging to the Provinces', regionCode: 'REGIONS' };
  return { region: f, regionCode: f.toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 16) };
}

const COUNTRY_RULES = [
  [/Congregazione della Missione/i, 'Italy'],
  [/HOLLAND|Panningen|Netherlands/i, 'Netherlands'],
  [/Bolivia|Cochabamba|El Alto|El Beni/i, 'Bolivia'],
  [/CHAD/i, 'Chad'],
  [/Angola/i, 'Angola'],
  [/Chile|Punta Arenas/i, 'Chile'],
  [/Papua New Guinea/i, 'Papua New Guinea'],
  [/Tunisie|Tunisia/i, 'Tunisia'],
  [/Solomon Islands/i, 'Solomon Islands'],
  [/Alaska|USA|United States|U\.S\.A\./i, 'United States'],
  [/Brasil|Brazil|Curitiba|Fortaleza|Rio de Janeiro|Tefé/i, 'Brazil'],
  [/Cameroon|Camerum/i, 'Cameroon'],
  [/Congo|Mbandaka/i, 'DR Congo'],
  [/Ethiopia/i, 'Ethiopia'],
  [/Eritrea/i, 'Eritrea'],
  [/Madagascar/i, 'Madagascar'],
  [/Mozambique/i, 'Mozambique'],
  [/Nigeria/i, 'Nigeria'],
  [/Centre America|Guatemala/i, 'Guatemala (Central America)'],
  [/Argentina/i, 'Argentina'],
  [/Colombia/i, 'Colombia'],
  [/Costa Rica/i, 'Costa Rica'],
  [/Cuba/i, 'Cuba'],
  [/Ecuador/i, 'Ecuador'],
  [/Mexico/i, 'Mexico'],
  [/Per[uù]/i, 'Peru'],
  [/Puerto Rico/i, 'Puerto Rico'],
  [/India/i, 'India'],
  [/China|Taipei/i, 'Taiwan / China'],
  [/Oceania|vincentians\.org\.au/i, 'Australia (Oceania)'],
  [/Vietnam|Da Lat/i, 'Vietnam'],
  [/Indonesia/i, 'Indonesia'],
  [/Philippines/i, 'Philippines'],
  [/Cyril and Methodius|Kyiv|Ukraine/i, 'Ukraine'],
  [/Austria-Germany|Wien/i, 'Austria / Germany'],
  [/France|Paris/i, 'France'],
  [/Hungary/i, 'Hungary'],
  [/Ireland/i, 'Ireland'],
  [/Italy|Roma/i, 'Italy'],
  [/Orient|Beyrouth|Lebanon/i, 'Lebanon (Orient)'],
  [/Poland/i, 'Poland'],
  [/Portugal/i, 'Portugal'],
  [/Spain|España|Zaragoza/i, 'Spain'],
  [/Slovakia/i, 'Slovakia'],
  [/Slovenia/i, 'Slovenia'],
  [/Albania|Skoder/i, 'Albania'],
  [/Czech Republic|Dobruška/i, 'Czech Republic'],
  [/Honduras/i, 'Honduras'],
  [/Kenya|Nairobi/i, 'Kenya'],
  [/Panama|Balboa/i, 'Panama'],
  [/Venezuela|Caracas/i, 'Venezuela'],
  [/Tanzania/i, 'Tanzania'],
  [/Haiti|Port-au-Prince/i, 'Haiti'],
  [/Rwanda-Burundi|Kabgayi/i, 'Rwanda / Burundi'],
];

function inferCountry(name, description) {
  const haystack = `${name} ${description}`;
  for (const [re, country] of COUNTRY_RULES) {
    if (re.test(haystack)) return country;
  }
  return 'Global';
}

function extractContacts(description) {
  const emails = [...new Set(description.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [])];
  const websites = [
    ...new Set(
      (description.match(/(?:https?:\/\/|www\.)[^\s,;)]+/gi) ?? []).map((u) =>
        u.startsWith('http') ? u : `https://${u}`
      )
    ),
  ];
  return { emails, websites };
}

function slugify(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function extractTag(xml, tagName) {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = xml.match(re);
  return m ? m[1] : '';
}

function parseKmlText(kmlText) {
  const folders = [];
  const folderRe = /<Folder\b[^>]*>([\s\S]*?)<\/Folder>/gi;
  let fm;
  while ((fm = folderRe.exec(kmlText)) !== null) {
    folders.push(fm[1]);
  }

  const items = [];
  const regionSummary = [];
  const seenIds = new Set();

  for (const folderXml of folders) {
    const rawFolderName = decodeXmlEntities(extractTag(folderXml, 'name')).trim();
    const { region, regionCode } = classifyRegion(rawFolderName);
    let count = 0;

    const pmRe = /<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/gi;
    let pm;
    while ((pm = pmRe.exec(folderXml)) !== null) {
      const pmXml = pm[1];
      const name = normalizeName(extractTag(pmXml, 'name'));
      const description = cleanDescription(extractTag(pmXml, 'description'));
      const coordsRaw = decodeXmlEntities(extractTag(pmXml, 'coordinates')).trim();
      const [lngStr, latStr] = coordsRaw.split(',');
      const lng = Number.parseFloat(lngStr);
      const lat = Number.parseFloat(latStr);
      const country = inferCountry(name, description);
      const { emails, websites } = extractContacts(description);

      let id = `${regionCode.toLowerCase()}-${slugify(name)}`;
      let suffix = 2;
      while (seenIds.has(id)) {
        id = `${regionCode.toLowerCase()}-${slugify(name)}-${suffix}`;
        suffix += 1;
      }
      seenIds.add(id);

      items.push({
        id,
        region,
        regionCode,
        regionFullName: rawFolderName,
        name,
        description,
        country,
        lat: Number.isFinite(lat) ? Number(lat.toFixed(6)) : null,
        lng: Number.isFinite(lng) ? Number(lng.toFixed(6)) : null,
        ...(emails.length > 0 ? { email: emails[0] } : {}),
        ...(websites.length > 0 ? { website: websites[0] } : {}),
      });
      count += 1;
    }

    regionSummary.push({
      code: regionCode,
      label: region,
      fullName: rawFolderName,
      count,
    });
  }

  return { items, regionSummary };
}

async function main() {
  let buf;
  if (SHOULD_FETCH) {
    await fs.mkdir(path.dirname(INPUT_PATH), { recursive: true });
    const res = await fetch(DEFAULT_URL);
    if (!res.ok) throw new Error(`Failed to download KML: HTTP ${res.status}`);
    buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(INPUT_PATH, buf);
  } else {
    buf = await fs.readFile(INPUT_PATH);
  }

  const isKmzZip = buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b;
  const kmlText = isKmzZip ? extractKmlFromKmzBuffer(buf) : buf.toString('utf8');

  if (isKmzZip) {
    await fs.writeFile(INPUT_PATH, kmlText, 'utf8');
  }

  const { items, regionSummary } = parseKmlText(kmlText);
  const outputPayload = {
    source: 'Google My Maps — Congregation of the Mission around the World',
    mapUrl: 'https://www.google.com/maps/d/u/0/viewer?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&femb=1&ll=-3.81666561775622e-14%2C55.452846649999984&z=1',
    kmlUrl: DEFAULT_URL,
    totalCount: items.length,
    regions: regionSummary,
    items,
  };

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
