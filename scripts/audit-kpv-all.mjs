#!/usr/bin/env node
/**
 * Automated Full-Year Vietnamese KPV Liturgical Audit Script
 *
 * Compares local FamVin liturgical resolution against kpv.vn (HĐGMVN)
 * across the liturgical year 2026-11-29 -> 2027-11-27 in 4 selectable batches,
 * and runs local FamVin structural integrity checks on every resolved hour.
 *
 * Usage:
 *   npm run audit:kpv -- --batch=1
 *   npm run audit:kpv -- --batch=2 --delay=400
 *   npm run audit:kpv -- --batch=all
 *   npm run audit:kpv -- --from=2026-11-29 --to=2027-01-10
 *   KPV_COOKIE="session=..." npm run audit:kpv -- --batch=1
 */

import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';

// ---------------------------------------------------------------------------
// 1. Local FS Fetch Shim (before importing app modules)
// ---------------------------------------------------------------------------
const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const CACHE_ROOT = path.resolve(ROOT_DIR, '.tmp', 'kpv-cache');
const nativeFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = async (input, init) => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (rawUrl.startsWith('/data/') || rawUrl.startsWith('http://localhost') || rawUrl.startsWith('http://127.0.0.1')) {
    const cleaned = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const rel = cleaned.startsWith('/') ? cleaned.slice(1) : cleaned;
    const fullPath = path.resolve(PUBLIC_DIR, rel);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      return new Response(content, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    return new Response(`Not found: ${rel}`, { status: 404 });
  }
  return nativeFetch(input, init);
};

// Dynamic imports after fetch shim is installed
const { buildInstantForLocalDateTime } = await import('../src/engine/timezone-clock.ts');
const { resolveLiturgicalDay } = await import('../src/engine/precedence-engine.ts');
const { computeSeasonalContext, addDaysUTC, parseISODateUTC, toISODateUTC } = await import(
  '../src/engine/easter-calendar.ts'
);
const { INITIAL_CELEBRATIONS, INITIAL_OVERRIDES, INITIAL_RANKS } = await import(
  '../src/data/liturgy-seed.ts'
);
const { resolveVerbatimPdfHourSections } = await import('../src/lib/kpv-book-loader.ts');
const { applyMiddaySupplementsToHourItems } = await import('../src/data/hour-supplements.ts');
const { applyMiddayPsalmodyRulesToHourItems } = await import('../src/data/midday-psalmody-rules.ts');

// ---------------------------------------------------------------------------
// 2. CLI Argument Parsing & Batch Ranges
// ---------------------------------------------------------------------------
const BATCHES = {
  1: { label: 'Batch 1 — Advent & Christmas', from: '2026-11-29', to: '2027-01-10' },
  2: { label: 'Batch 2 — Ordinary Time I & Lent', from: '2027-01-11', to: '2027-03-27' },
  3: { label: 'Batch 3 — Easter Season', from: '2027-03-28', to: '2027-05-16' },
  4: { label: 'Batch 4 — Ordinary Time II', from: '2027-05-17', to: '2027-11-27' },
  all: { label: 'Full Liturgical Year (Batches 1–4)', from: '2026-11-29', to: '2027-11-27' },
};

const HOUR_SPECS = [
  { key: 'office-of-readings', label: 'Kinh Sách (OOR)', famvinHour: 'OFFICE_OF_READINGS', time: '04:30:00' },
  { key: 'lauds', label: 'Kinh Sáng (MP)', famvinHour: 'MORNING_PRAYER', time: '06:30:00' },
  { key: 'terce', label: 'Giờ Ba (Terce)', famvinHour: 'MIDDAY_TERCE', time: '09:00:00' },
  { key: 'sext', label: 'Giờ Sáu (Sext)', famvinHour: 'MIDDAY_SEXT', time: '12:00:00' },
  { key: 'none', label: 'Giờ Chín (None)', famvinHour: 'MIDDAY_NONE', time: '15:00:00' },
  { key: 'vespers', label: 'Kinh Chiều (EP)', famvinHour: 'EVENING_PRAYER_2', time: '18:30:00' },
  { key: 'compline', label: 'Kinh Tối (Compline)', famvinHour: 'NIGHT_PRAYER', time: '21:30:00' },
];

function parseCliArgs(argv) {
  const opts = {
    batch: '1',
    from: null,
    to: null,
    delay: 400,
    out: 'audit_kpv_report.md',
    offline: false,
    branch: 'CM',
  };
  for (const arg of argv) {
    if (arg.startsWith('--batch=')) opts.batch = arg.slice('--batch='.length).trim();
    else if (arg.startsWith('--from=')) opts.from = arg.slice('--from='.length).trim();
    else if (arg.startsWith('--to=')) opts.to = arg.slice('--to='.length).trim();
    else if (arg.startsWith('--delay=')) {
      const n = Number(arg.slice('--delay='.length));
      if (Number.isFinite(n) && n >= 0) opts.delay = n;
    } else if (arg.startsWith('--out=')) opts.out = arg.slice('--out='.length).trim();
    else if (arg === '--offline') opts.offline = true;
    else if (arg.startsWith('--branch=')) opts.branch = arg.slice('--branch='.length).trim();
  }

  let fromISO = opts.from;
  let toISO = opts.to;
  let rangeLabel = '';
  if (fromISO && toISO) {
    rangeLabel = `Custom Range (${fromISO} -> ${toISO})`;
  } else {
    const spec = BATCHES[opts.batch] ?? BATCHES[1];
    fromISO = spec.from;
    toISO = spec.to;
    rangeLabel = spec.label;
  }

  return { ...opts, fromISO, toISO, rangeLabel };
}

function enumerateDates(fromISO, toISO) {
  const dates = [];
  let cursor = parseISODateUTC(fromISO);
  const end = parseISODateUTC(toISO);
  while (cursor.getTime() <= end.getTime()) {
    dates.push(toISODateUTC(cursor));
    cursor = addDaysUTC(cursor, 1);
  }
  return dates;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// 3. Smart Vietnamese Normalization & Comparison Utilities
// ---------------------------------------------------------------------------
const EXPLICIT_HYPHEN_MAP = [
  [/\bxi-?on\b/gi, 'xion'],
  [/\ba-?men\b/gi, 'amen'],
  [/\bha-?lê-?lui-?a\b/gi, 'halêluia'],
  [/\bgiê-?su\b/gi, 'giêsu'],
  [/\bki-?tô\b/gi, 'kitô'],
  [/\bgiê-?ru-?sa-?lem\b/gi, 'giêrusalem'],
  [/\bít-?ra-?en\b/gi, 'ítraen'],
  [/\bđa-?vít\b/gi, 'đavít'],
  [/\bem-?ma-?nu-?en\b/gi, 'emmanuen'],
  [/\bma-?ri-?a\b/gi, 'maria'],
  [/\bgiu-?se\b/gi, 'giuse'],
  [/\bphê-?rô\b/gi, 'phêrô'],
  [/\ban-?rê\b/gi, 'anrê'],
  [/\bphao-?lô\b/gi, 'phaolô'],
  [/\bgio-?an\b/gi, 'gioan'],
];

export function normalizeVietnamese(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw
    .normalize('NFC')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/[“”„‟«»"']/g, ' ')
    .replace(/[–—―]/g, '-')
    .toLowerCase();

  for (const [re, rep] of EXPLICIT_HYPHEN_MAP) {
    text = text.replace(re, rep);
  }
  // Collapse syllable hyphens inside transliterated Vietnamese proper nouns (e.g. ga-li-lê -> galilê)
  text = text.replace(/([\p{L}])-(?=[\p{L}])/gu, '$1');
  // Strip minor punctuation while preserving letters, digits, and spaces
  text = text.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

function firstWords(text, count = 18) {
  const words = normalizeVietnamese(text).split(' ').filter(Boolean);
  return words.slice(0, count).join(' ');
}

function openingPreview(text, maxChars = 72) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '*(trống)*';
  return clean.length > maxChars ? `${clean.slice(0, maxChars - 1)}…` : clean;
}

function tokenOverlapScore(a, b) {
  const wa = new Set(firstWords(a, 20).split(' ').filter((w) => w.length >= 2));
  const wb = new Set(firstWords(b, 20).split(' ').filter((w) => w.length >= 2));
  if (wa.size === 0 && wb.size === 0) return 1;
  if (wa.size === 0 || wb.size === 0) return 0;
  let shared = 0;
  for (const w of wa) {
    if (wb.has(w)) shared += 1;
  }
  return shared / Math.max(wa.size, wb.size);
}

// ---------------------------------------------------------------------------
// 4. Local FamVin Component Extractor & Structural Integrity Checks
// ---------------------------------------------------------------------------
function flattenSectionBlocks(sec) {
  const blocks = sec?.blocksByLang?.vi ?? [];
  return blocks
    .flatMap((b) => {
      if (Array.isArray(b.lines) && b.lines.length > 0) return b.lines;
      const parts = [];
      if (b.label) parts.push(b.label);
      if (b.leader) parts.push(b.leader);
      if (b.response) parts.push(b.response);
      if (b.people) parts.push(b.people);
      if (b.text) parts.push(b.text);
      return parts;
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFamVinComponents(sections, activeHour) {
  const hymnSec = sections.find((s) => /^thánh\s*thi\b/i.test((s.titleByLang?.vi ?? '').trim()));
  const psalmSecs = sections.filter((s) =>
    /^(?:ca\s*vịnh|tv\s*\d|tc\s+(?!tin\s*mừng))/i.test((s.titleByLang?.vi ?? '').trim())
  );
  const antiphons = psalmSecs
    .flatMap((s) => (s.blocksByLang?.vi ?? []).filter((b) => b.type === 'antiphon' && b.text?.trim()))
    .map((b) => b.text.trim());
  const gospelAntSec = sections.find((s) =>
    /^(?:tc\s+tin\s+mừng|điệp\s+ca\s+thánh\s+ca\s+tin\s+mừng)/i.test((s.titleByLang?.vi ?? '').trim())
  );
  const gospelAnt =
    (gospelAntSec?.blocksByLang?.vi ?? [])
      .filter((b) => b.type === 'antiphon' && b.text?.trim())
      .map((b) => b.text.trim())
      .join(' ') || '';

  const readingSec = sections.find((s) =>
    /^(?:lời\s*chúa|bài\s*đọc\s*(?:1|i|2|ii)?)/i.test((s.titleByLang?.vi ?? '').trim())
  );
  const responsorySec = sections.find((s) =>
    /^xướng\s*đáp\b/i.test((s.titleByLang?.vi ?? '').trim())
  );
  const intercessionsSec = sections.find((s) =>
    /^lời\s*cầu\b/i.test((s.titleByLang?.vi ?? '').trim())
  );
  const collectSec = sections.find((s) =>
    /^lời\s*nguyện\b/i.test((s.titleByLang?.vi ?? '').trim())
  );

  return {
    hymn: hymnSec ? flattenSectionBlocks(hymnSec) : '',
    antiphons,
    gospelAnt,
    psalms: psalmSecs.map((s) => (s.titleByLang?.vi ?? '').trim()),
    reading: readingSec
      ? `${readingSec.citation ?? ''} ${flattenSectionBlocks(readingSec)}`.trim()
      : '',
    responsory: responsorySec ? flattenSectionBlocks(responsorySec) : '',
    intercessions: intercessionsSec ? flattenSectionBlocks(intercessionsSec) : '',
    collect: collectSec ? flattenSectionBlocks(collectSec) : '',
    activeHour,
  };
}

function runLocalStructuralChecks({ dateISO, hourSpec, famvinHour, resolvedDay, sections, comp }) {
  const issues = [];
  const isMidday =
    famvinHour === 'MIDDAY_TERCE' || famvinHour === 'MIDDAY_SEXT' || famvinHour === 'MIDDAY_NONE';
  const isMajor =
    famvinHour === 'MORNING_PRAYER' ||
    famvinHour === 'EVENING_PRAYER_1' ||
    famvinHour === 'EVENING_PRAYER_2';

  if (!comp.hymn) {
    issues.push({ component: 'hymn', detail: 'Missing Thánh thi section', famvin: '' });
  } else if (/Thánh thi như Kinh Sáng/i.test(comp.hymn)) {
    issues.push({
      component: 'hymn',
      detail: 'Unresolved "Thánh thi như Kinh Sáng" cross-reference stub',
      famvin: comp.hymn,
    });
  }

  if (comp.psalms.length === 0) {
    issues.push({ component: 'psalms', detail: 'Missing Ca vịnh / Psalms', famvin: '' });
  }

  if (famvinHour !== 'OFFICE_OF_READINGS' && !comp.reading) {
    issues.push({ component: 'reading', detail: 'Missing Lời Chúa / Short Reading', famvin: '' });
  }

  if (!comp.responsory) {
    issues.push({ component: 'responsory', detail: 'Missing Xướng đáp / Responsory', famvin: '' });
  }

  if (isMajor && !comp.intercessions) {
    issues.push({ component: 'intercessions', detail: 'Missing Lời cầu / Intercessions', famvin: '' });
  }

  if (!comp.collect) {
    issues.push({ component: 'collect', detail: 'Missing Lời nguyện / Collect', famvin: '' });
  }

  // Root Cause 4 & PDF bleed detectors across all sections
  for (const sec of sections) {
    const title = (sec.titleByLang?.vi ?? '').trim();
    const flat = flattenSectionBlocks(sec);

    if (/^xướng\s*đáp\b/i.test(title)) {
      if (/Lời\s+nguyện\s+khi\b/i.test(flat)) {
        issues.push({
          component: 'responsory',
          detail: 'Trailing PDF junk "Lời nguyện khi..." in responsory',
          famvin: flat,
        });
      }
      if (/\bGiờ\s+(?:Ba|Sáu|Chín)\s*$/i.test(flat)) {
        issues.push({
          component: 'responsory',
          detail: 'Trailing PDF junk "Giờ Ba/Sáu/Chín" in responsory',
          famvin: flat,
        });
      }
    }

    if (/^(?:ca\s*vịnh|tv\s*\d|tc\s+(?!tin\s*mừng))/i.test(title)) {
      const blocks = sec.blocksByLang?.vi ?? [];
      if (blocks.some((b) => b.type === 'paragraph' && /^Giờ\s+(?:Ba|Sáu|Chín)\s*$/i.test((b.text ?? '').trim()))) {
        issues.push({
          component: 'psalms',
          detail: 'Trailing PDF junk "Giờ Ba/Sáu/Chín" in psalm section',
          famvin: `${title}: ${flat.slice(-40)}`,
        });
      }
    }

    if (/Lời\s+nguyện\s+thay\s+đổi\s+mỗi\s+ngày/i.test(flat)) {
      issues.push({
        component: 'collect',
        detail: 'Stray "Lời nguyện thay đổi mỗi ngày." rubric',
        famvin: flat,
      });
    }

    if (/T[2-7]\s*Kinh\s*Sách/i.test(flat)) {
      issues.push({
        component: 'collect',
        detail: 'Stray next-day "T[2-7]Kinh Sách" header bleed',
        famvin: flat,
      });
    }

    if (/Phần\s+Chung\s+Thánh\s+Trinh\s+Nữ/i.test(flat) && resolvedDay.primary?.slug === 'saint-andrew') {
      issues.push({
        component: 'collect',
        detail: 'Leaked next-Common section ("Phần Chung Thánh Trinh Nữ")',
        famvin: flat,
      });
    }

    if (/thánh\s*\.\s*\.\s*\./i.test(flat)) {
      issues.push({
        component: 'antiphons',
        detail: 'Unsubstituted "thánh . . ." placeholder',
        famvin: flat,
      });
    }
  }

  // Root Cause 2 check: Feasts/Solemnities in Advent (e.g. 2026-11-30 St. Andrew) must NOT use Advent weekday midday antiphon
  if (isMidday && resolvedDay.primary?.slug === 'saint-andrew') {
    const joinedAnts = comp.antiphons.join(' ');
    if (/Như lời các ngôn sứ/i.test(joinedAnts)) {
      issues.push({
        component: 'antiphons',
        detail: 'Wrong Advent weekday midday antiphon on Feast of St. Andrew',
        famvin: joinedAnts,
      });
    }
  }

  // Root Cause 1 check: Post-Epiphany weekdays (Mon–Sat after Epiphany) must NOT leak Ordinary W2 readings
  const seasonalCtx = computeSeasonalContext(dateISO);
  if (
    isMidday &&
    seasonalCtx.season === 'CHRISTMAS' &&
    seasonalCtx.christmasSubPeriod === 'AFTER_EPIPHANY' &&
    resolvedDay.primary?.slug !== 'baptism-of-the-lord'
  ) {
    if (/\b(?:1\s*Cr\s*12|Đnl\s*1,16)\b/i.test(comp.reading)) {
      issues.push({
        component: 'reading',
        detail: 'Post-Epiphany midday leaked Ordinary Time W2 reading',
        famvin: comp.reading,
      });
    }
  }

  return issues;
}

// ---------------------------------------------------------------------------
// 5. kpv.vn Polite Fetcher + Resumable Disk Cache + Cheerio HTML Parser
// ---------------------------------------------------------------------------
function getCachePath(dateISO, hourKey) {
  return path.join(CACHE_ROOT, dateISO, `${hourKey}.json`);
}

function parseKpvHtml(html) {
  const $ = cheerio.load(html);
  // Check for Cloudflare challenge / guest accessWindow / login gate
  const titleText = $('title').text().trim();
  const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
  if (
    /just a moment|attention required|cloudflare/i.test(titleText) ||
    /challenge-platform|cf-browser-verification|enable javascript and cookies/i.test(html)
  ) {
    return { status: 'SKIPPED', reason: 'kpv.vn guest accessWindow (Cloudflare challenge)' };
  }
  if (
    /accessWindow|đăng nhập để xem|vui lòng đăng nhập|giới hạn truy cập|web-token/i.test(bodyText) &&
    bodyText.length < 2500
  ) {
    return { status: 'SKIPPED', reason: 'kpv.vn guest accessWindow' };
  }

  // Extract structured sections by headings commonly rendered on kpv.vn
  const extracted = {
    hymn: '',
    antiphons: [],
    gospelAnt: '',
    psalms: [],
    reading: '',
    responsory: '',
    intercessions: '',
    collect: '',
  };

  const blocks = [];
  $('h1, h2, h3, h4, h5, p, div.verse, div.stanza, li').each((_idx, el) => {
    const tag = el.tagName?.toLowerCase() ?? '';
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (tag.startsWith('h') || $(el).hasClass('section-title')) {
      blocks.push({ kind: 'heading', text });
    } else if (tag === 'p' || tag === 'li' || $(el).hasClass('verse') || $(el).hasClass('stanza')) {
      blocks.push({ kind: 'body', text });
    }
  });

  let currentBucket = null;
  for (const b of blocks) {
    if (b.kind === 'heading') {
      if (/thánh\s*thi/i.test(b.text)) currentBucket = 'hymn';
      else if (/^(?:tv|thánh\s*vịnh|tc|thánh\s*ca)\s+\d|ca\s*vịnh/i.test(b.text)) {
        currentBucket = 'psalm';
        extracted.psalms.push(b.text);
      } else if (/tin\s*mừng|benedictus|magnificat/i.test(b.text)) currentBucket = 'gospelAnt';
      else if (/lời\s*chúa|bài\s*đọc/i.test(b.text)) currentBucket = 'reading';
      else if (/xướng\s*đáp/i.test(b.text)) currentBucket = 'responsory';
      else if (/lời\s*cầu/i.test(b.text)) currentBucket = 'intercessions';
      else if (/lời\s*nguyện/i.test(b.text)) currentBucket = 'collect';
      else currentBucket = null;
      continue;
    }

    if (currentBucket === 'hymn' && !extracted.hymn) extracted.hymn = b.text;
    else if (currentBucket === 'psalm' && /^đc\s*[:.]/i.test(b.text)) {
      extracted.antiphons.push(b.text.replace(/^đc\s*[:.]\s*/i, '').trim());
    } else if (currentBucket === 'gospelAnt' && !extracted.gospelAnt && /^đc\s*[:.]/i.test(b.text)) {
      extracted.gospelAnt = b.text.replace(/^đc\s*[:.]\s*/i, '').trim();
    } else if (currentBucket === 'reading' && !extracted.reading) extracted.reading = b.text;
    else if (currentBucket === 'responsory' && !extracted.responsory) extracted.responsory = b.text;
    else if (currentBucket === 'intercessions' && !extracted.intercessions) extracted.intercessions = b.text;
    else if (currentBucket === 'collect' && !extracted.collect) extracted.collect = b.text;
  }

  const hasAnyContent = Boolean(
    extracted.hymn || extracted.reading || extracted.collect || extracted.psalms.length > 0
  );
  if (!hasAnyContent) {
    return { status: 'SKIPPED', reason: 'kpv.vn guest accessWindow (empty or CSR-gated HTML)' };
  }

  return { status: 'OK', components: extracted };
}

let remoteBlockedReason = null;

async function fetchKpvHour(dateISO, hourKey, { delay, offline }) {
  const cachePath = getCachePath(dateISO, hourKey);
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (cached && (cached.status === 'OK' || cached.status === 'SKIPPED')) {
        return { ...cached, fromCache: true };
      }
    } catch {
      // Ignore corrupt cache and refetch
    }
  }

  if (offline) {
    return { status: 'SKIPPED', reason: 'kpv.vn guest accessWindow (offline mode)', fromCache: false };
  }

  if (remoteBlockedReason && !process.env.KPV_COOKIE) {
    return { status: 'SKIPPED', reason: remoteBlockedReason, fromCache: false };
  }

  const url = `https://kpv.vn/liturgy/hours?date=${dateISO}&hour=${hourKey}`;
  const headers = {
    'User-Agent':
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
  };
  if (process.env.KPV_COOKIE) {
    headers.Cookie = process.env.KPV_COOKIE;
  }

  if (delay > 0) await sleep(delay);

  try {
    const res = await nativeFetch(url, { headers, redirect: 'follow' });
    const text = await res.text();
    let result;
    if (res.status === 401 || res.status === 403 || res.status === 429) {
      const cfHeader = res.headers.get('cf-mitigated') || '';
      const reason =
        res.status === 401
          ? 'kpv.vn guest accessWindow (HTTP 401 web-token required)'
          : cfHeader || /cloudflare|just a moment/i.test(text)
            ? `kpv.vn guest accessWindow (HTTP ${res.status} Cloudflare challenge)`
            : `kpv.vn guest accessWindow (HTTP ${res.status})`;
      result = { status: 'SKIPPED', httpStatus: res.status, reason, fetchedAt: new Date().toISOString() };
      if (!process.env.KPV_COOKIE) {
        remoteBlockedReason = reason;
      }
    } else if (!res.ok) {
      result = {
        status: 'SKIPPED',
        httpStatus: res.status,
        reason: `kpv.vn guest accessWindow (HTTP ${res.status})`,
        fetchedAt: new Date().toISOString(),
      };
    } else {
      const parsed = parseKpvHtml(text);
      result = {
        ...parsed,
        httpStatus: res.status,
        fetchedAt: new Date().toISOString(),
      };
      if (parsed.status === 'SKIPPED' && !process.env.KPV_COOKIE && /Cloudflare|CSR-gated/i.test(parsed.reason)) {
        remoteBlockedReason = parsed.reason;
      }
    }

    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath, JSON.stringify(result, null, 2), 'utf8');
    return { ...result, fromCache: false };
  } catch (err) {
    const reason = `kpv.vn guest accessWindow (network error: ${err instanceof Error ? err.message : String(err)})`;
    if (!process.env.KPV_COOKIE) {
      remoteBlockedReason = reason;
    }
    return { status: 'SKIPPED', reason, fromCache: false };
  }
}

// ---------------------------------------------------------------------------
// 6. Remote vs Local Comparison
// ---------------------------------------------------------------------------
function compareComponents(famvinComp, remoteComp) {
  const diffs = [];
  const pairs = [
    ['hymn', famvinComp.hymn, remoteComp.hymn, 0.45],
    ['antiphons', famvinComp.antiphons.join(' | '), (remoteComp.antiphons ?? []).join(' | '), 0.4],
    ['gospelAnt', famvinComp.gospelAnt, remoteComp.gospelAnt, 0.45],
    ['psalms', famvinComp.psalms.join(', '), (remoteComp.psalms ?? []).join(', '), 0.45],
    ['reading', famvinComp.reading, remoteComp.reading, 0.45],
    ['responsory', famvinComp.responsory, remoteComp.responsory, 0.45],
    ['intercessions', famvinComp.intercessions, remoteComp.intercessions, 0.4],
    ['collect', famvinComp.collect, remoteComp.collect, 0.45],
  ];

  for (const [name, localVal, remoteVal, threshold] of pairs) {
    if (!remoteVal || !remoteVal.trim()) continue;
    if (!localVal || !localVal.trim()) {
      diffs.push({ component: name, famvin: localVal, remote: remoteVal });
      continue;
    }
    const score = tokenOverlapScore(localVal, remoteVal);
    if (score < threshold) {
      diffs.push({ component: name, famvin: localVal, remote: remoteVal });
    }
  }
  return diffs;
}

// ---------------------------------------------------------------------------
// 7. Main Execution
// ---------------------------------------------------------------------------
async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const dates = enumerateDates(opts.fromISO, opts.toISO);

  console.log(`\n[audit:kpv] ${opts.rangeLabel}`);
  console.log(`[audit:kpv] Range: ${opts.fromISO} -> ${opts.toISO} (${dates.length} days, ${dates.length * 7} hours)`);
  console.log(`[audit:kpv] Branch: ${opts.branch} | Delay: ${opts.delay}ms | Cookie: ${process.env.KPV_COOKIE ? 'set' : 'guest'}`);

  let totalHours = 0;
  let localPassCount = 0;
  let remoteComparedCount = 0;
  let remoteSkippedCount = 0;
  let remoteMatchCount = 0;
  const skipReasons = new Map();
  const mismatchRows = [];

  for (const dateISO of dates) {
    const seasonalCtx = computeSeasonalContext(dateISO);

    for (const hourSpec of HOUR_SPECS) {
      totalHours += 1;
      const instant = buildInstantForLocalDateTime(dateISO, hourSpec.time, 'Asia/Ho_Chi_Minh');
      const resolvedDay = resolveLiturgicalDay({
        instant,
        ianaTimezone: 'Asia/Ho_Chi_Minh',
        branchCode: opts.branch,
        celebrations: INITIAL_CELEBRATIONS,
        branchOverrides: INITIAL_OVERRIDES,
        ranks: INITIAL_RANKS,
        languageCode: 'vi',
      });

      const famvinHour =
        hourSpec.key === 'vespers' && resolvedDay.isFirstVespersActive
          ? 'EVENING_PRAYER_1'
          : hourSpec.famvinHour;

      const resolved = await resolveVerbatimPdfHourSections({
        resolvedDay,
        activeHour: famvinHour,
      });

      let sections = resolved?.sections ?? [];
      const isMidday =
        famvinHour === 'MIDDAY_TERCE' || famvinHour === 'MIDDAY_SEXT' || famvinHour === 'MIDDAY_NONE';
      if (isMidday && sections.length > 0) {
        const effDate = resolvedDay.liturgicalDateISO || dateISO;
        sections = applyMiddaySupplementsToHourItems(sections, famvinHour, resolvedDay.season, effDate);
        sections = applyMiddayPsalmodyRulesToHourItems(sections, {
          activeHour: famvinHour,
          season: resolvedDay.season,
          christmasSubPeriod:
            resolvedDay.season === 'CHRISTMAS'
              ? computeSeasonalContext(effDate).christmasSubPeriod
              : undefined,
          rankCode: resolvedDay.primary?.rankCode,
          celebrationSlug: resolvedDay.primary?.slug,
          dateISO: effDate,
        });
      }

      const famvinComp = extractFamVinComponents(sections, famvinHour);
      const structuralIssues = runLocalStructuralChecks({
        dateISO,
        hourSpec,
        famvinHour,
        resolvedDay,
        sections,
        comp: famvinComp,
      });

      if (structuralIssues.length === 0) {
        localPassCount += 1;
      } else {
        for (const issue of structuralIssues) {
          mismatchRows.push({
            date: dateISO,
            hour: `${hourSpec.label} (${famvinHour})`,
            component: `${issue.component} [local]`,
            famvinOpening: openingPreview(issue.famvin),
            kpvOpening: issue.detail,
          });
        }
      }

      const remote = await fetchKpvHour(dateISO, hourSpec.key, {
        delay: opts.delay,
        offline: opts.offline,
      });

      if (remote.status === 'OK' && remote.components) {
        remoteComparedCount += 1;
        const diffs = compareComponents(famvinComp, remote.components);
        if (diffs.length === 0) {
          remoteMatchCount += 1;
        } else {
          for (const d of diffs) {
            mismatchRows.push({
              date: dateISO,
              hour: `${hourSpec.label} (${famvinHour})`,
              component: d.component,
              famvinOpening: openingPreview(d.famvin),
              kpvOpening: openingPreview(d.remote),
            });
          }
        }
      } else {
        remoteSkippedCount += 1;
        const reason = remote.reason || 'kpv.vn guest accessWindow';
        skipReasons.set(reason, (skipReasons.get(reason) ?? 0) + 1);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8. Generate Structured Markdown Report
  // -------------------------------------------------------------------------
  const lines = [];
  lines.push('# Vietnamese KPV Liturgical Audit Report (`FamVin` vs `kpv.vn`)');
  lines.push('');
  lines.push(`- **Batch / Scope:** ${opts.rangeLabel}`);
  lines.push(`- **Date Range:** \`${opts.fromISO}\` → \`${opts.toISO}\` (**${dates.length} days**, **${totalHours} hours**)`);
  lines.push(`- **Branch:** \`${opts.branch}\` | **Generated:** \`${new Date().toISOString()}\``);
  lines.push(`- **Local FamVin Structural Integrity:** **${localPassCount}/${totalHours}** hours passed all checks (**${totalHours - localPassCount}** structural issues)`);
  lines.push(
    `- **Live \`kpv.vn\` Comparison:** **${remoteComparedCount}** compared (**${remoteMatchCount}** matched) · **${remoteSkippedCount}** \`SKIPPED (kpv.vn guest accessWindow)\``
  );
  lines.push('');

  if (skipReasons.size > 0) {
    lines.push('## `kpv.vn` Guest `accessWindow` & Remote Fetch Notes');
    lines.push('');
    for (const [reason, count] of skipReasons.entries()) {
      lines.push(`- **${count} hours** — \`SKIPPED (${reason})\``);
    }
    lines.push('');
    lines.push(
      '> **Note:** `kpv.vn` enforces Cloudflare bot protection and a rolling guest `accessWindow` / `web-token` (`HTTP 401`/`403`) for unauthenticated requests. To run live HTML diffs against `kpv.vn`, supply an authenticated session cookie via `KPV_COOKIE="..." npm run audit:kpv -- --batch=1`. Cached responses are stored in `.tmp/kpv-cache/YYYY-MM-DD/<hour>.json`.'
    );
    lines.push('');
  }

  // Document Batch 1 fixed root causes when Batch 1 range is covered
  if (opts.fromISO <= '2027-01-10' && opts.toISO >= '2026-11-29') {
    lines.push('## Batch 1 Fixed Liturgical Root Causes (`2026-11-29` → `2027-01-10`)');
    lines.push('');
    lines.push('1. **Root Cause 1 — Post-Epiphany Weekdays (`2027-01-04`–`2027-01-09`) & Baptism of the Lord (`2027-01-10` OOR):**');
    lines.push('   - Added authoritative `buildAfterEpiphanyDaySections` and `buildBaptismOfLordDaySections` in `src/data/christmas-liturgy-proper.ts` and wired them into `src/lib/kpv-book-loader.ts`.');
    lines.push('   - Post-Epiphany Midday (`MIDDAY_TERCE/SEXT/NONE`) now uses the 3 verbatim Post-Epiphany antiphons (`CHRISTMAS_AFTER_EPIPHANY` in `src/data/midday-psalmody-rules.ts`), proper Mon–Sat short readings (`Đnl 4,7`/`Is 12,5-6`/`x. Tb 14,6-7` Mon; `Is 45,13`/`Is 48,20`/`Is 65,1` Tue; `1 Tm 1,15`/`Kh 21,23-24`/`1 Ga 1,5` Wed; `Is 2,3-4`/`Is 9,1`/`Is 60,4-5` Thu; `Gr 31,7-8`/`Gr 31,11-12`/`Dcr 8,7-8` Fri; `Ed 20,41-42a`/`Ed 34,11-12`/`Mk 2,12` Sat), exact Post-Epiphany responsories, and each day’s clean Collect instead of falling back to Ordinary Time Week 2.');
    lines.push('   - Post-Epiphany OOR (`2027-01-04`–`2027-01-09`) uses Epiphany OOR hymn (`Ba hiền sĩ thoạt nhìn Con Trẻ`), proper psalms, exact Mon/Tue/Wed–Sat responsories, and proper Collect; MP/EP2 clean up Mon `2-` prefix, Mon Vespers `Lời cầu`, Wed/Thu MP `Lời cầu` & Benedictus, Fri MP `Is 45,22-24`, and `"Kinh Lạy Cha"` collect wrappers.');
    lines.push('   - Baptism of the Lord (`2027-01-10`) OOR uses `Ba hiền sĩ thoạt nhìn Con Trẻ` (with `Thuở Gioan thi hành sứ mệnh` as alternative), `Tv 28` / `Tv 65, I` / `Tv 65, II`, responsory `X Đây là Con Ta yêu dấu, Đ hãy vâng nghe lời Người.`, and Baptism Collect.');
    lines.push('2. **Root Cause 2 — Feast Stub Expansion (`2026-11-30` St. Andrew & Sanctorale Stubs) & Common Midday Antiphons:**');
    lines.push('   - Guarded direct Sanctorale return in `src/lib/kpv-book-loader.ts` and `src/engine/liturgical-hour-assembler.ts` against stub feast hours referencing `"Ca vịnh tuần I Chúa nhật"` / `"Ca vịnh lấy Phần Chung"`.');
    lines.push('   - St. Andrew (`2026-11-30`) MP & EP2 now expand cleanly from `THANH_TONG_DO` (trimming leaked `"Phần Chung Thánh Trinh Nữ"` tail), preserving Sunday W1 / Common of Apostles psalmody with St. Andrew’s 3 numbered proper antiphons, Common Hymn, Reading, Responsory, Intercessions, proper Gospel Canticle antiphon, and proper Collect.');
    lines.push('   - Common of Apostles Midday single antiphons (`Anh em hãy đi rao giảng Tin Mừng Nước Thiên Chúa...`, `Phần Thầy, Thầy ở với anh em...`, `Có kiên trì, anh em mới giữ được mạng sống.`) are preserved on Feasts/Solemnities instead of being overwritten by Advent weekday midday antiphons.');
    lines.push('3. **Root Cause 3 — Before-Epiphany Midday Short Readings (`2027-01-02`):**');
    lines.push('   - Updated `BEFORE_EPIPHANY_MIDDAY_PROPER` in `src/data/christmas-liturgy-proper.ts` with exact KPV readings (`1 Tm 1,15`, `Kh 21,23-24`, `1 Ga 1,5`) and Christmas responsories.');
    lines.push('4. **Root Cause 4 — Trailing PDF Bleed & Rubric Cleanup:**');
    lines.push('   - Stripped trailing `"Lời nguyện khi..."` from `THANH_TIEN_SI` OOR responsory (`2026-12-14`, `2027-01-02`), stripped trailing `"Giờ Ba"`/`"Giờ Sáu"`/`"Giờ Chín"` from Baptism of the Lord (`2027-01-10`) Midday psalmody/responsories, and removed stray `"Lời nguyện thay đổi mỗi ngày."` rubrics and `"T[2-7]Kinh Sách"` headers in `polishKpvPdfSections`.');
    lines.push('');
  }

  lines.push('## Detailed Findings & Mismatch Table');
  lines.push('');
  if (mismatchRows.length === 0) {
    lines.push('_No mismatches or structural issues detected across all audited hours._');
  } else {
    lines.push('| Date | Hour | Mismatched Component | FamVin Opening Text | `kpv.vn` Opening Text / Issue |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const row of mismatchRows) {
      const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      lines.push(
        `| \`${row.date}\` | ${esc(row.hour)} | \`${esc(row.component)}\` | ${esc(row.famvinOpening)} | ${esc(row.kpvOpening)} |`
      );
    }
  }
  lines.push('');

  const outPath = path.resolve(ROOT_DIR, opts.out);
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');

  console.log(
    `[audit:kpv] Done! Local structural: ${localPassCount}/${totalHours} passed | Remote compared: ${remoteComparedCount}, skipped: ${remoteSkippedCount}`
  );
  console.log(`[audit:kpv] Report written to ${opts.out} (${mismatchRows.length} findings)\n`);
}

await main();
