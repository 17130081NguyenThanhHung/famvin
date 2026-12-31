#!/usr/bin/env node
/**
 * Unified Static Liturgy Sync Script (Mass Readings + Liturgy of the Hours)
 *
 * Strictly LOCAL STATIC JSON ONLY — ZERO Firestore writes/publishes.
 *
 * Usage:
 *   npm run sync:liturgy
 *   node scripts/sync-liturgy-all.mjs --only=mass --lang=vi --from=2026-12-23 --to=2027-01-05
 *   node scripts/sync-liturgy-all.mjs --only=hours --lang=en --dry-run
 *   node scripts/sync-liturgy-all.mjs --lang=all --delay=500 --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import {
  formatSaigonDateTime,
  summarizeEntryDiff,
  writeSyncSummaryFiles,
} from './lib/liturgy-sync-summary.mjs';

const ROOT_DIR = process.cwd();
const MASS_DIR = path.resolve(ROOT_DIR, 'public/data/mass-readings');
const HOURS_DIR = path.resolve(ROOT_DIR, 'public/data/liturgy-hours');
const KPV_VI_OOR_PATH = path.resolve(ROOT_DIR, 'public/data/kpv-book/oor-readings-vi.json');
const KPV_EN_OOR_PATH = path.resolve(ROOT_DIR, 'public/data/kpv-book-en/oor-readings-en.json');

const MIN_DELAY_MS = 400;
const REQUEST_TIMEOUT_MS = 8000;

const KPV_HOURS_SLUGS = [
  'office_of_readings',
  'lauds',
  'terce',
  'sext',
  'none',
  'vespers',
  'compline',
];

function shiftDateISO(dateISO, deltaDays) {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function parseCliArgs(argv, referenceDate = new Date()) {
  const todayISO = formatSaigonDateTime(referenceDate).dateISO;
  const opts = {
    only: 'all', // all | mass | hours
    lang: 'all', // vi | en | all
    from: todayISO,
    to: todayISO,
    days: null,
    delay: 400,
    dryRun: false,
  };

  let hasFrom = false;
  let hasTo = false;

  for (const arg of argv) {
    if (arg.startsWith('--only=')) {
      const val = arg.slice('--only='.length).trim().toLowerCase();
      if (val === 'mass' || val === 'hours' || val === 'all') opts.only = val;
    } else if (arg.startsWith('--lang=')) {
      const val = arg.slice('--lang='.length).trim().toLowerCase();
      if (val === 'vi' || val === 'en' || val === 'all') opts.lang = val;
    } else if (arg.startsWith('--from=')) {
      const val = arg.slice('--from='.length).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        opts.from = val;
        hasFrom = true;
      }
    } else if (arg.startsWith('--to=')) {
      const val = arg.slice('--to='.length).trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
        opts.to = val;
        hasTo = true;
      }
    } else if (arg.startsWith('--days=')) {
      const n = Number(arg.slice('--days='.length).trim());
      if (Number.isFinite(n) && n >= 1) {
        opts.days = Math.min(60, Math.floor(n));
      }
    } else if (arg.startsWith('--delay=')) {
      const n = Number(arg.slice('--delay='.length));
      if (Number.isFinite(n)) opts.delay = Math.max(MIN_DELAY_MS, Math.floor(n));
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    }
  }

  if (opts.days !== null) {
    if (!hasFrom && !hasTo) {
      const back = Math.floor((opts.days - 1) / 2);
      const forward = opts.days - 1 - back;
      opts.from = shiftDateISO(todayISO, -back);
      opts.to = shiftDateISO(todayISO, forward);
    } else if (hasFrom && !hasTo) {
      opts.to = shiftDateISO(opts.from, opts.days - 1);
    } else if (!hasFrom && hasTo) {
      opts.from = shiftDateISO(opts.to, -(opts.days - 1));
    }
  }

  if (opts.to < opts.from) {
    opts.to = opts.from;
  }

  opts.delay = Math.max(MIN_DELAY_MS, opts.delay);
  return opts;
}

function enumerateDateRange(fromISO, toISO) {
  const dates = [];
  const cursor = new Date(`${fromISO}T00:00:00Z`);
  const end = new Date(`${toISO}T00:00:00Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Atomic JSON writer (temp file + rename) so partially written JSON can never corrupt static assets.
 */
function writeJsonAtomic(filePath, payload) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

const DEFAULT_STATIC_VERSION_FILES = {
  massReadings: {
    vi: '/data/mass-readings/vi.json',
    en: '/data/mass-readings/en.json',
    fr: '/data/mass-readings/fr.json',
    es: '/data/mass-readings/es.json',
    it: '/data/mass-readings/it.json',
  },
  liturgyHours: {
    vi: '/data/liturgy-hours/vi.json',
    en: '/data/liturgy-hours/en.json',
    fr: '/data/liturgy-hours/fr.json',
    es: '/data/liturgy-hours/es.json',
    it: '/data/liturgy-hours/it.json',
  },
  globalPresence: '/data/global-presence.json',
};

/**
 * Updates `public/data/version.json` whenever any static JSON file changed
 * (or if `public/data/version.json` does not yet exist).
 * Version format: `YYYY.MM.DD.<seq>` (increments `<seq>` if today's date matches, else starts at `.1`).
 *
 * @param {{ rootDir?: string; changedFiles?: string[]; now?: Date; dryRun?: boolean }} [options]
 */
export function bumpStaticDataVersionManifest({
  rootDir = ROOT_DIR,
  changedFiles = [],
  now = new Date(),
  dryRun = false,
} = {}) {
  const manifestPath = path.resolve(rootDir, 'public/data/version.json');
  const exists = fs.existsSync(manifestPath);
  const hasJsonChanges =
    Array.isArray(changedFiles) &&
    changedFiles.some(
      (file) => typeof file === 'string' && file.endsWith('.json') && file !== 'public/data/version.json'
    );

  const existing = readJsonSafe(manifestPath);
  if (exists && !hasJsonChanges) {
    return { updated: false, manifest: existing };
  }

  const datePrefix = formatSaigonDateTime(now).dateISO.replace(/-/g, '.');
  let nextSeq = 1;
  if (typeof existing?.version === 'string') {
    const match = existing.version.trim().match(/^(\d{4}\.\d{2}\.\d{2})\.(\d+)$/);
    if (match && match[1] === datePrefix) {
      const parsedSeq = Number(match[2]);
      if (Number.isFinite(parsedSeq) && parsedSeq >= 1) {
        nextSeq = parsedSeq + 1;
      }
    }
  }

  const existingFiles = existing && typeof existing.files === 'object' && existing.files ? existing.files : {};
  const nextManifest = {
    version: `${datePrefix}.${nextSeq}`,
    updatedAt: now instanceof Date ? now.toISOString() : new Date(now).toISOString(),
    files: {
      massReadings: {
        ...DEFAULT_STATIC_VERSION_FILES.massReadings,
        ...(existingFiles.massReadings && typeof existingFiles.massReadings === 'object'
          ? existingFiles.massReadings
          : {}),
      },
      liturgyHours: {
        ...DEFAULT_STATIC_VERSION_FILES.liturgyHours,
        ...(existingFiles.liturgyHours && typeof existingFiles.liturgyHours === 'object'
          ? existingFiles.liturgyHours
          : {}),
      },
      globalPresence:
        typeof existingFiles.globalPresence === 'string' && existingFiles.globalPresence.trim()
          ? existingFiles.globalPresence.trim()
          : DEFAULT_STATIC_VERSION_FILES.globalPresence,
    },
  };

  if (!dryRun) {
    writeJsonAtomic(manifestPath, nextManifest);
    if (Array.isArray(changedFiles) && !changedFiles.includes('public/data/version.json')) {
      changedFiles.push('public/data/version.json');
    }
  }

  return { updated: true, manifest: nextManifest };
}

/**
 * Clean liturgical HTML sanitizer:
 * - Strips navigation menus, buttons, modals, popups, scripts, styles
 * - Preserves `<sup>` verse numbers when `preserveVerseSup` is true
 * - Preserves poetic line breaks for Psalms, Hymns, and Te Deum when `poetic` is true
 * - Normalizes liturgical response turns (`X / Đ`)
 */
export function sanitizeLiturgicalHtml(rawHtml, options = {}) {
  const { preserveVerseSup = true, poetic = false } = options;
  if (typeof rawHtml !== 'string' || !rawHtml.trim()) return '';

  const $ = cheerio.load(`<div id="__root">${rawHtml}</div>`);
  const root = $('#__root');

  root
    .find(
      'script, style, noscript, nav, header, footer, button, input, select, form, iframe, svg, .menu, .navbar, .nav, .modal, .popup, .toast, .tooltip, [role="dialog"], [role="navigation"], [aria-modal="true"]'
    )
    .remove();

  // Preserve <sup> verse markers explicitly before text extraction
  if (preserveVerseSup) {
    root.find('sup').each((_, el) => {
      const txt = $(el).text().trim();
      if (/^\d+[a-z]?$/i.test(txt)) {
        $(el).replaceWith(`<sup>${txt}</sup> `);
      }
    });
  }

  // Convert line breaks and paragraphs into clean newlines
  root.find('br').replaceWith('\n');
  root.find('p, div, li, blockquote').each((_, el) => {
    $(el).append('\n\n');
  });

  let text = root.text();

  // Restore preserved <sup> tags cleanly if escaped or kept inline
  text = text
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n');

  // Normalize liturgical antiphonal turns (X. / Đ. / X: / Đ:)
  text = text
    .replace(/(^|\n)\s*[X✕]\s*[.:–—-]?\s+/g, '$1X. ')
    .replace(/(^|\n)\s*[ĐD]\s*[.:–—-]\s+/g, '$1Đ. ')
    .replace(/(^|\n)\s*Đáp\s*:\s*/gi, '$1Đ. ');

  if (poetic) {
    // Keep single line breaks inside stanzas, collapse 3+ blank lines to double newline
    text = text.replace(/\n{3,}/g, '\n\n').trim();
  } else {
    // Collapse single wraps within prose paragraphs while keeping paragraph boundaries
    text = text
      .split(/\n{2,}/)
      .map((para) => para.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim())
      .filter(Boolean)
      .join('\n\n');
  }

  return text;
}

/**
 * Validates that a candidate Mass reading entry has non-empty title and scripture content.
 * Prevents empty/error HTTP responses from ever overwriting valid curated entries.
 */
export function isValidMassEntry(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (typeof entry.title !== 'string' || entry.title.trim().length < 3) return false;
  if (!entry.parts || typeof entry.parts !== 'object') return false;
  const first = entry.parts.FIRST_READING;
  const gospel = entry.parts.GOSPEL;
  const hasFirst = Boolean(first && Array.isArray(first.paragraphs) && first.paragraphs.some((p) => p.trim().length > 15));
  const hasGospel = Boolean(gospel && Array.isArray(gospel.paragraphs) && gospel.paragraphs.some((p) => p.trim().length > 15));
  return hasFirst && hasGospel;
}

async function fetchWithTimeout(url, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'FamVin-Liturgy-Static-Sync/1.0 (+https://famvin.org)',
        Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
        ...headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, text: '' };
    }
    const text = await res.text();
    return { ok: true, status: res.status, text };
  } catch (err) {
    return { ok: false, status: 0, text: '', error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

function parseKpvMassHtml(html, dateISO) {
  const $ = cheerio.load(html);
  $('script, style, nav, header, footer, button, .modal, .popup, [role="dialog"]').remove();

  const title =
    $('h1, .liturgy-title, .feast-title').first().text().replace(/\s+/g, ' ').trim() || '';
  if (!title) return null;

  const extractPart = (headingRegex, poetic = false) => {
    const headings = $('h2, h3, h4, strong, .reading-title').toArray();
    for (const el of headings) {
      const labelText = $(el).text().trim();
      if (!headingRegex.test(labelText)) continue;
      const container = $(el).closest('section, article, .reading-block, .card, div');
      const rawHtml = container.length ? container.html() || '' : '';
      const cleaned = sanitizeLiturgicalHtml(rawHtml, { preserveVerseSup: true, poetic });
      const paragraphs = cleaned
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0 && p !== labelText);
      if (paragraphs.length > 0) {
        return { label: labelText, paragraphs };
      }
    }
    return null;
  };

  const first = extractPart(/Bài\s*Đọc\s*(I|1)\b/i, false);
  const psalm = extractPart(/Đáp\s*Ca/i, true);
  const second = extractPart(/Bài\s*Đọc\s*(II|2)\b/i, false);
  const acclamation = extractPart(/Tung\s*Hô\s*Tin\s*Mừng/i, false);
  const gospel = extractPart(/Tin\s*Mừng/i, false);

  const parts = {};
  if (first) parts.FIRST_READING = { label: 'Bài Đọc I', paragraphs: first.paragraphs };
  if (psalm) parts.RESPONSORIAL_PSALM = { label: 'Đáp Ca', paragraphs: psalm.paragraphs };
  if (second) parts.SECOND_READING = { label: 'Bài Đọc II', paragraphs: second.paragraphs };
  if (acclamation) {
    parts.GOSPEL_ACCLAMATION = {
      label: 'Tung Hô Tin Mừng',
      acclamationVerse: acclamation.paragraphs[0],
      paragraphs: acclamation.paragraphs,
    };
  }
  if (gospel) parts.GOSPEL = { label: 'Tin Mừng', paragraphs: gospel.paragraphs };

  const entry = {
    id: dateISO,
    liturgicalKey: dateISO,
    dateRef: dateISO,
    mmdd: dateISO.slice(5, 10),
    title,
    parts,
  };

  return isValidMassEntry(entry) ? entry : null;
}

function readRawSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function serializeJson(payload) {
  return `${JSON.stringify(payload, null, 2)}\n`;
}

function toRelPosix(filePath) {
  return path.relative(ROOT_DIR, filePath).split(path.sep).join('/');
}

async function syncKpvMassVi(dates, opts) {
  const targetPath = path.join(MASS_DIR, 'vi.json');
  const beforeRaw = readRawSafe(targetPath);
  const existing = readJsonSafe(targetPath) || {
    schemaVersion: '1.0.0',
    packId: 'mass-readings-vi',
    cycle: 'CUSTOM',
    language: 'vi',
    lastSyncedAt: new Date().toISOString(),
    totalEntries: 0,
    sourceAttribution: 'Bài Đọc Thánh Lễ — Nhóm Phiên Dịch Các Giờ Kinh Phụng Vụ (kpv.vn)',
    entries: {},
  };
  const beforeEntries = structuredClone(existing.entries || {});

  let fetchedOk = 0;
  let addedCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  let errorCount = 0;
  const changes = [];
  const changedFiles = [];

  for (const dateISO of dates) {
    const url = `https://kpv.vn/liturgy/mass-readings?date=${dateISO}`;
    const res = await fetchWithTimeout(url);
    await sleep(opts.delay);

    if (!res.ok || !res.text) {
      errorCount++;
      changes.push({
        dateISO,
        lang: 'VI',
        sectionLabel: 'Thánh Lễ',
        action: 'Bỏ qua do lỗi nguồn',
        detail: res.status
          ? `Nguồn kpv.vn trả về HTTP ${res.status} (giữ nguyên dữ liệu hiện có)`
          : `Không thể kết nối nguồn kpv.vn (${res.error || 'timeout'})`,
      });
      continue;
    }

    const parsed = parseKpvMassHtml(res.text, dateISO);
    if (!parsed || !isValidMassEntry(parsed)) {
      errorCount++;
      changes.push({
        dateISO,
        lang: 'VI',
        sectionLabel: 'Thánh Lễ',
        action: 'Bỏ qua do lỗi nguồn',
        detail: 'Nội dung trả về từ kpv.vn không đầy đủ (giữ nguyên dữ liệu hiện có)',
      });
      continue;
    }

    fetchedOk++;
    // Match existing canonical key by dateRef/mmdd when present so we never duplicate canonical entries
    const existingKey = Object.keys(existing.entries).find(
      (k) => existing.entries[k]?.dateRef === dateISO
    );
    const key = existingKey || parsed.liturgicalKey;
    if (existing.entries[key] && isValidMassEntry(existing.entries[key])) {
      // Safe Write: preserve curated entry if already valid and non-empty
      unchangedCount++;
      continue;
    }

    const beforeEntry = beforeEntries[key] || null;
    const nextEntry = { ...parsed, id: key, liturgicalKey: key };
    existing.entries[key] = nextEntry;

    if (!beforeEntry) {
      addedCount++;
      changes.push({
        dateISO,
        lang: 'VI',
        sectionLabel: 'Thánh Lễ',
        action: 'Thêm mới',
        detail: summarizeEntryDiff(null, nextEntry, 'mass'),
      });
    } else {
      updatedCount++;
      changes.push({
        dateISO,
        lang: 'VI',
        sectionLabel: 'Thánh Lễ',
        action: 'Cập nhật',
        detail: summarizeEntryDiff(beforeEntry, nextEntry, 'mass'),
      });
    }
  }

  const totalChanged = addedCount + updatedCount;
  existing.totalEntries = Object.keys(existing.entries).length;
  if (totalChanged > 0) {
    existing.lastSyncedAt = new Date().toISOString();
    const afterRaw = serializeJson(existing);
    if (afterRaw !== beforeRaw) {
      if (!opts.dryRun) {
        writeJsonAtomic(targetPath, existing);
      }
      changedFiles.push(toRelPosix(targetPath));
    }
  }

  return {
    target: 'mass-readings/vi.json',
    fetchedOk,
    updated: totalChanged,
    skipped: errorCount,
    addedCount,
    updatedCount,
    unchangedCount,
    errorCount,
    changes,
    changedFiles,
    totalEntries: existing.totalEntries,
  };
}

async function syncDivineOfficeMetadataEn(dates, opts) {
  const massTargetPath = path.join(MASS_DIR, 'en.json');
  const hoursManifestPath = path.join(HOURS_DIR, 'en.json');
  const existingMass = readJsonSafe(massTargetPath);
  const existingHours = readJsonSafe(hoursManifestPath);
  const beforeHoursRaw = readRawSafe(hoursManifestPath);

  let calendarFetched = 0;
  let unchangedCount = 0;
  let errorCount = 0;
  const changes = [];
  const changedFiles = [];

  // Polite metadata check against divineoffice.org WP REST API (never overwrites curated Public Domain texts)
  for (const dateISO of dates.slice(0, 7)) {
    const compact = dateISO.replace(/-/g, '');
    const url = `https://divineoffice.org/wp-json/do/v1/calendar?date=${compact}`;
    const res = await fetchWithTimeout(url, { Accept: 'application/json' });
    await sleep(opts.delay);
    if (res.ok && res.text) {
      try {
        const parsed = JSON.parse(res.text);
        if (parsed && typeof parsed === 'object') {
          calendarFetched++;
          unchangedCount++;
          continue;
        }
      } catch {
        // Non-JSON response ignored cleanly
      }
    }
    errorCount++;
    changes.push({
      dateISO,
      lang: 'EN',
      sectionLabel: 'Kinh Sách',
      action: 'Bỏ qua do lỗi nguồn',
      detail: res.status
        ? `Nguồn divineoffice.org trả về HTTP ${res.status}`
        : `Không thể kết nối divineoffice.org (${res.error || 'timeout'})`,
    });
  }

  if (existingHours && !opts.dryRun && calendarFetched > 0) {
    const oorData = readJsonSafe(KPV_EN_OOR_PATH);
    existingHours.totalEntries = oorData?.byKey ? Object.keys(oorData.byKey).length : existingHours.totalEntries || 0;
    existingHours.lastSyncedAt = new Date().toISOString();
    const afterRaw = serializeJson(existingHours);
    if (afterRaw !== beforeHoursRaw) {
      writeJsonAtomic(hoursManifestPath, existingHours);
      changedFiles.push(toRelPosix(hoursManifestPath));
    }
  }

  return {
    target: 'mass-readings/en.json + liturgy-hours/en.json',
    fetchedOk: calendarFetched,
    updated: 0,
    skipped: errorCount,
    addedCount: 0,
    updatedCount: 0,
    unchangedCount,
    errorCount,
    changes,
    changedFiles,
    totalEntries: existingMass?.entries ? Object.keys(existingMass.entries).length : 0,
    note: 'Curated Public Domain English texts preserved (metadata-only sync)',
  };
}

async function syncKpvHoursVi(dates, opts) {
  const manifestPath = path.join(HOURS_DIR, 'vi.json');
  const beforeRaw = readRawSafe(manifestPath);
  const manifest = readJsonSafe(manifestPath);
  const oorData = readJsonSafe(KPV_VI_OOR_PATH);

  let probedOk = 0;
  let unchangedCount = 0;
  let errorCount = 0;
  const changes = [];
  const changedFiles = [];

  // Politely verify availability of Office of Readings on kpv.vn without overwriting curated KPV texts
  for (const dateISO of dates) {
    const url = `https://kpv.vn/liturgy/hours?date=${dateISO}&hour=${KPV_HOURS_SLUGS[0]}`;
    const res = await fetchWithTimeout(url);
    await sleep(opts.delay);
    if (res.ok && res.text && sanitizeLiturgicalHtml(res.text, { poetic: true }).length > 100) {
      probedOk++;
      unchangedCount++;
    } else {
      errorCount++;
      changes.push({
        dateISO,
        lang: 'VI',
        sectionLabel: 'Kinh Sách',
        action: 'Bỏ qua do lỗi nguồn',
        detail: res.status
          ? `Nguồn kpv.vn trả về HTTP ${res.status} (giữ nguyên dữ liệu KPV hiện có)`
          : `Không thể kiểm tra Kinh Sách trên kpv.vn (${res.error || 'timeout'})`,
      });
    }
  }

  const totalEntries = oorData?.byDate ? Object.keys(oorData.byDate).length : manifest?.totalEntries || 0;
  if (manifest && !opts.dryRun && probedOk > 0) {
    manifest.totalEntries = totalEntries;
    manifest.lastSyncedAt = new Date().toISOString();
    const afterRaw = serializeJson(manifest);
    if (afterRaw !== beforeRaw) {
      writeJsonAtomic(manifestPath, manifest);
      changedFiles.push(toRelPosix(manifestPath));
    }
  }

  return {
    target: 'liturgy-hours/vi.json',
    fetchedOk: probedOk,
    updated: 0,
    skipped: errorCount,
    addedCount: 0,
    updatedCount: 0,
    unchangedCount,
    errorCount,
    changes,
    changedFiles,
    totalEntries,
  };
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const dates = enumerateDateRange(opts.from, opts.to);

  console.log(
    `[sync:liturgy] mode=${opts.only} lang=${opts.lang} range=${opts.from}..${opts.to} (${dates.length}d) delay=${opts.delay}ms dryRun=${opts.dryRun}`
  );

  const results = [];

  try {
    if ((opts.only === 'all' || opts.only === 'mass') && (opts.lang === 'all' || opts.lang === 'vi')) {
      results.push(await syncKpvMassVi(dates, opts));
    }
    if ((opts.only === 'all' || opts.only === 'hours') && (opts.lang === 'all' || opts.lang === 'vi')) {
      results.push(await syncKpvHoursVi(dates, opts));
    }
    if (opts.lang === 'all' || opts.lang === 'en') {
      results.push(await syncDivineOfficeMetadataEn(dates, opts));
    }

    for (const r of results) {
      console.log(
        `  • ${r.target}: fetchedOk=${r.fetchedOk}, updated=${r.updated}, skipped=${r.skipped}, totalEntries=${r.totalEntries}${r.note ? ` (${r.note})` : ''}`
      );
    }

    const addedCount = results.reduce((sum, r) => sum + (r.addedCount || 0), 0);
    const updatedCount = results.reduce((sum, r) => sum + (r.updatedCount || 0), 0);
    const unchangedCount = results.reduce((sum, r) => sum + (r.unchangedCount || 0), 0);
    const errorCount = results.reduce((sum, r) => sum + (r.errorCount || 0), 0);
    const changes = results.flatMap((r) => r.changes || []);
    const changedFiles = Array.from(new Set(results.flatMap((r) => r.changedFiles || [])));

    const nowDate = new Date();
    const versionBump = bumpStaticDataVersionManifest({
      rootDir: ROOT_DIR,
      changedFiles,
      now: nowDate,
      dryRun: opts.dryRun,
    });
    if (versionBump.updated && !opts.dryRun) {
      console.log(
        `[sync:liturgy] Updated public/data/version.json -> ${versionBump.manifest.version}`
      );
    }

    const nowInfo = formatSaigonDateTime(nowDate);
    const syncMeta = {
      ranAt: nowInfo.iso,
      dateISO: nowInfo.dateISO,
      displayTime: nowInfo.displayTime,
      status: addedCount + updatedCount > 0 || changedFiles.length > 0 ? 'updated' : 'unchanged',
      mode: opts.only,
      lang: opts.lang,
      range: { from: opts.from, to: opts.to, days: dates.length },
      addedCount,
      updatedCount,
      unchangedCount,
      errorCount,
      changedFiles,
      changes,
    };

    if (!opts.dryRun) {
      writeSyncSummaryFiles({ rootDir: ROOT_DIR, syncMeta });
      console.log('[sync:liturgy] Sync summary written to docs/liturgy-sync-summary.md');
    } else {
      console.log(
        `[sync:liturgy] Dry-run summary: added=${addedCount}, updated=${updatedCount}, unchanged=${unchangedCount}, errors=${errorCount}, changedFiles=${changedFiles.length} (skipped disk writes)`
      );
    }
  } catch (err) {
    if (!opts.dryRun) {
      const nowInfo = formatSaigonDateTime();
      writeSyncSummaryFiles({
        rootDir: ROOT_DIR,
        syncMeta: {
          ranAt: nowInfo.iso,
          dateISO: nowInfo.dateISO,
          displayTime: nowInfo.displayTime,
          status: 'error',
          mode: opts.only,
          lang: opts.lang,
          range: { from: opts.from, to: opts.to, days: dates.length },
          addedCount: 0,
          updatedCount: 0,
          unchangedCount: 0,
          errorCount: 1,
          changedFiles: [],
          changes: [
            {
              dateISO: nowInfo.dateISO,
              lang: opts.lang === 'all' ? 'VI' : opts.lang.toUpperCase(),
              sectionLabel: 'Thánh Lễ',
              action: 'Bỏ qua do lỗi nguồn',
              detail: err instanceof Error ? err.message : String(err),
            },
          ],
        },
      });
    }
    throw err;
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isDirectRun) {
  main().catch((err) => {
    console.error('[sync:liturgy] Failed:', err);
    process.exitCode = 1;
  });
}
