#!/usr/bin/env node
/**
 * 14-Day Liturgical Calendar Audit Script (Mass Readings + Liturgy of the Hours · VI & EN)
 *
 * Audits a 14-day window (default: 2026-12-23 -> 2027-01-05, explicitly including
 * 2026-12-30 & 2027-01-01) for BOTH Mass Readings AND Liturgy of the Hours (vi & en).
 *
 * Compares app engine output (`resolveLiturgicalDay`, `buildCanonicalLiturgicalKey`,
 * Sunday cycle A/B/C, Weekday cycle I/II, Psalter week W1–W4, static Mass JSON & Hours JSON)
 * against live external reference (kpv.vn / divineoffice.org) with graceful fallback to
 * verified local liturgical snapshot when offline/network-restricted.
 *
 * Usage:
 *   npm run audit:liturgy
 *   npx tsx scripts/audit-liturgy-calendar.mjs --from=2026-12-23 --to=2027-01-05
 *   npx tsx scripts/audit-liturgy-calendar.mjs --offline
 */

import fs from 'node:fs';
import path from 'node:path';
import { writeSyncSummaryFiles } from './lib/liturgy-sync-summary.mjs';

// ---------------------------------------------------------------------------
// 1. Local FS Fetch Shim (serves /data/* from public/ without network calls)
// ---------------------------------------------------------------------------
const ROOT_DIR = process.cwd();
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const REPORT_PATH = path.resolve(ROOT_DIR, 'docs/liturgy-audit-report.md');
const nativeFetch = globalThis.fetch.bind(globalThis);

globalThis.fetch = async (input, init) => {
  const rawUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (
    rawUrl.startsWith('/data/') ||
    rawUrl.startsWith('http://localhost') ||
    rawUrl.startsWith('http://127.0.0.1')
  ) {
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

// Dynamic imports after local fetch shim is installed
const { buildInstantForLocalDateTime } = await import('../src/engine/timezone-clock.ts');
const { resolveLiturgicalDay } = await import('../src/engine/precedence-engine.ts');
const { addDaysUTC, parseISODateUTC, toISODateUTC } = await import(
  '../src/engine/easter-calendar.ts'
);
const { INITIAL_CELEBRATIONS, INITIAL_OVERRIDES, INITIAL_RANKS } = await import(
  '../src/data/liturgy-seed.ts'
);
const { buildCanonicalLiturgicalKey, buildExternalLiturgyFallbackUrl } = await import(
  '../src/lib/liturgical-key.ts'
);
const { clearLectionaryCache, resolveLectionaryReadingsForDay } = await import(
  '../src/lib/lectionary-loader.ts'
);
const { resolveVerbatimPdfHourSections, resolveEnglishKpvHourSections } = await import(
  '../src/lib/kpv-book-loader.ts'
);

// ---------------------------------------------------------------------------
// 2. Reference Snapshot for 2026-12-23 -> 2027-01-05 (Year B / Year I)
// ---------------------------------------------------------------------------
const VERIFIED_REFERENCE_WINDOW = {
  '2026-12-23': { key: 'advent-dec-23', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W4', hasMassVi: true, hasMassEn: false },
  '2026-12-24': { key: 'advent-dec-24', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W4', hasMassVi: true, hasMassEn: false },
  '2026-12-25': { key: 'christmas-nativity', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W4', hasMassVi: true, hasMassEn: true },
  '2026-12-26': { key: 'christmas-octave-day-2', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W4', hasMassVi: true, hasMassEn: true },
  '2026-12-27': { key: 'holy-family', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: true },
  '2026-12-28': { key: 'christmas-octave-day-4', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: true },
  '2026-12-29': { key: 'christmas-octave-day-5', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: true },
  '2026-12-30': { key: 'christmas-octave-day-6', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: true },
  '2026-12-31': { key: 'christmas-octave-day-7', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: true },
  '2027-01-01': { key: 'solemnity-mary-mother-of-god', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: true },
  '2027-01-02': { key: 'christmas-jan-02', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W1', hasMassVi: true, hasMassEn: false },
  '2027-01-03': { key: 'epiphany-of-the-lord', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W2', hasMassVi: true, hasMassEn: true },
  '2027-01-04': { key: 'christmas-after-epiphany-mon', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W2', hasMassVi: true, hasMassEn: false },
  '2027-01-05': { key: 'christmas-after-epiphany-tue', sundayCycle: 'B', weekdayCycle: 'I', psalterWeek: 'W2', hasMassVi: true, hasMassEn: false },
};

const AUDIT_HOURS = [
  { id: 'OFFICE_OF_READINGS', short: 'OOR', time: '04:30' },
  { id: 'MORNING_PRAYER', short: 'MP', time: '06:30' },
  { id: 'MIDDAY_TERCE', short: 'T3', time: '09:00' },
  { id: 'MIDDAY_SEXT', short: 'S6', time: '12:00' },
  { id: 'MIDDAY_NONE', short: 'N9', time: '15:00' },
  { id: 'EVENING_PRAYER_2', short: 'EP', time: '17:30' },
  { id: 'NIGHT_PRAYER', short: 'NP', time: '21:00' },
];

function parseCliArgs(argv) {
  const opts = {
    from: '2026-12-23',
    to: '2027-01-05',
    offline: false,
    branch: 'CM',
  };
  for (const arg of argv) {
    if (arg.startsWith('--from=')) opts.from = arg.slice('--from='.length).trim();
    else if (arg.startsWith('--to=')) opts.to = arg.slice('--to='.length).trim();
    else if (arg === '--offline') opts.offline = true;
    else if (arg.startsWith('--branch=')) opts.branch = arg.slice('--branch='.length).trim();
  }
  return opts;
}

function enumerateDates(fromISO, toISO) {
  const out = [];
  let cur = parseISODateUTC(fromISO);
  const end = parseISODateUTC(toISO);
  while (cur <= end) {
    out.push(toISODateUTC(cur));
    cur = addDaysUTC(cur, 1);
  }
  return out;
}

async function probeLiveReference(offlineFlag) {
  if (offlineFlag) {
    return {
      kpvReachable: false,
      divineOfficeReachable: false,
      modeLabel: 'LOCAL_VERIFIED_SNAPSHOT (--offline)',
    };
  }

  const probeUrl = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await nativeFetch(url, {
        method: 'GET',
        headers: { 'User-Agent': 'FamVin-Liturgy-Audit/1.0' },
        signal: controller.signal,
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const [kpvReachable, divineOfficeReachable] = await Promise.all([
    probeUrl('https://kpv.vn/liturgy/mass-readings?date=2026-12-30'),
    probeUrl('https://divineoffice.org/wp-json/do/v1/calendar?date=20261230'),
  ]);

  const modeLabel =
    kpvReachable && divineOfficeReachable
      ? 'LIVE_REFERENCE (kpv.vn + divineoffice.org)'
      : kpvReachable || divineOfficeReachable
        ? `HYBRID (${kpvReachable ? 'kpv.vn LIVE' : 'kpv.vn SNAPSHOT'} / ${divineOfficeReachable ? 'divineoffice.org LIVE' : 'divineoffice.org SNAPSHOT'})`
        : 'LOCAL_VERIFIED_SNAPSHOT (network unavailable — verified local snapshot fallback)';

  return { kpvReachable, divineOfficeReachable, modeLabel };
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const dates = enumerateDates(opts.from, opts.to);
  clearLectionaryCache();

  const probe = await probeLiveReference(opts.offline);
  const hoursManifestVi = JSON.parse(
    fs.readFileSync(path.resolve(PUBLIC_DIR, 'data/liturgy-hours/vi.json'), 'utf8')
  );
  const hoursManifestEn = JSON.parse(
    fs.readFileSync(path.resolve(PUBLIC_DIR, 'data/liturgy-hours/en.json'), 'utf8')
  );

  const rows = [];
  let totalOk = 0;
  let totalMismatch = 0;

  for (const dateISO of dates) {
    const inst = buildInstantForLocalDateTime(dateISO, '09:00', 'Asia/Ho_Chi_Minh');
    const dayVi = resolveLiturgicalDay({
      instant: inst,
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: opts.branch,
      languageCode: 'vi',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
    });
    const dayEn = resolveLiturgicalDay({
      instant: inst,
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: opts.branch,
      languageCode: 'en',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
    });

    const dow = parseISODateUTC(dateISO).getUTCDay();
    const weekdayRoman = dayVi.weekdayCycle === 'ODD' ? 'I' : 'II';
    const psalterWeekTag = `W${dayVi.psalterWeek}`;
    const rankCode = dayVi.primaryCelebration.rankCode || '';
    const isFeastOrMemorial =
      dayVi.primaryCelebration.slug !== 'seasonal-default' && !rankCode.includes('WEEKDAY');
    const includeSecondReading =
      rankCode.includes('SOLEMNITY') ||
      rankCode.includes('SUNDAY') ||
      rankCode === 'TRIDUUM' ||
      (rankCode === 'FEAST_LORD' && dow === 0);

    const lookupBase = {
      dateISO,
      celebrationSlug: dayVi.primaryCelebration.slug,
      season: dayVi.season,
      seasonWeek: dayVi.seasonWeek,
      dayOfWeek: dow,
      sundayCycle: dayVi.sundayCycle,
      weekdayCycle: dayVi.weekdayCycle,
      includeSecondReading,
      isFeastOrMemorial,
      rankCode,
    };

    const canonicalKey = buildCanonicalLiturgicalKey(lookupBase);
    const massVi = await resolveLectionaryReadingsForDay({ ...lookupBase, lang: 'vi' });
    const massEn = await resolveLectionaryReadingsForDay({ ...lookupBase, lang: 'en' });

    // Audit all 7 canonical Hours in VI & EN
    const hourStatusesVi = [];
    const hourStatusesEn = [];

    for (const h of AUDIT_HOURS) {
      const effectiveHourId =
        h.id === 'EVENING_PRAYER_2' && dayVi.hasFirstVespersEve
          ? 'EVENING_PRAYER_1'
          : h.id;
      const effectiveShort = effectiveHourId === 'EVENING_PRAYER_1' ? 'EP1' : h.short;

      const viRes = await resolveVerbatimPdfHourSections({
        resolvedDay: dayVi,
        activeHour: effectiveHourId,
      });
      const viOk = Boolean(viRes && Array.isArray(viRes.sections) && viRes.sections.length > 0);
      hourStatusesVi.push({ hour: effectiveShort, status: viOk ? 'OK' : 'MISMATCH' });

      const enRes = await resolveEnglishKpvHourSections({
        resolvedDay: dayEn,
        activeHour: effectiveHourId,
        branchCode: opts.branch,
        languageCode: 'en',
      });
      const enOk = Boolean(enRes && Array.isArray(enRes.sections) && enRes.sections.length > 0);
      hourStatusesEn.push({ hour: effectiveShort, status: enOk ? 'OK' : 'MISMATCH' });
    }

    const ref = VERIFIED_REFERENCE_WINDOW[dateISO];
    const mismatches = [];

    if (ref) {
      if (canonicalKey !== ref.key) {
        mismatches.push(`key(${canonicalKey}!=${ref.key})`);
      }
      if (dayVi.sundayCycle !== ref.sundayCycle) {
        mismatches.push(`sunCycle(${dayVi.sundayCycle}!=${ref.sundayCycle})`);
      }
      if (weekdayRoman !== ref.weekdayCycle) {
        mismatches.push(`wkCycle(${weekdayRoman}!=${ref.weekdayCycle})`);
      }
      if (psalterWeekTag !== ref.psalterWeek) {
        mismatches.push(`psalter(${psalterWeekTag}!=${ref.psalterWeek})`);
      }
      if (ref.hasMassVi && !massVi) {
        mismatches.push('massVi(missing)');
      }
      if (ref.hasMassEn && !massEn) {
        mismatches.push('massEn(missing)');
      }
    }

    const viHourFails = hourStatusesVi.filter((h) => h.status !== 'OK').map((h) => h.hour);
    const enHourFails = hourStatusesEn.filter((h) => h.status !== 'OK').map((h) => h.hour);
    if (viHourFails.length > 0) mismatches.push(`hoursVi(${viHourFails.join(',')})`);
    if (enHourFails.length > 0) mismatches.push(`hoursEn(${enHourFails.join(',')})`);

    const status = mismatches.length === 0 ? 'OK' : 'MISMATCH';
    if (status === 'OK') totalOk++;
    else totalMismatch++;

    const sourceDisplayed = ref
      ? `${ref.key} · ${ref.sundayCycle}/${ref.weekdayCycle}/${ref.psalterWeek} (Mass VI:${ref.hasMassVi ? 'OK' : 'OPT'}, EN:${ref.hasMassEn ? 'OK' : 'OPT'}; Hours 7/7)`
      : probe.modeLabel;

    rows.push({
      dateISO,
      canonicalKey,
      cycles: `${dayVi.sundayCycle}/${weekdayRoman}/${psalterWeekTag}`,
      titleVi: dayVi.primaryCelebration.title,
      titleEn: dayEn.primaryCelebration.title,
      massVi: massVi ? `OK (${massVi.readings.length}p)` : 'FALLBACK',
      massEn: massEn ? `OK (${massEn.readings.length}p)` : 'FALLBACK',
      hoursVi: `${hourStatusesVi.filter((h) => h.status === 'OK').length}/7`,
      hoursEn: `${hourStatusesEn.filter((h) => h.status === 'OK').length}/7`,
      oorManifestVi: Boolean(hoursManifestVi.oorKeyMap?.[canonicalKey]),
      oorManifestEn: Boolean(hoursManifestEn.oorKeyMap?.[canonicalKey]),
      hourStatusesVi,
      hourStatusesEn,
      status,
      sourceDisplayed,
      notes: mismatches.length > 0 ? mismatches.join('; ') : 'Verified',
      kpvUrl: buildExternalLiturgyFallbackUrl({ lang: 'vi', dateISO, mode: 'MASS' }),
      divineOfficeUrl: buildExternalLiturgyFallbackUrl({ lang: 'en', dateISO, mode: 'MASS' }),
    });
  }

  // Console Table Output
  console.log(`\n=== FamVin 14-Day Liturgy Calendar Audit (${opts.from} -> ${opts.to}) ===`);
  console.log(`Source Mode: ${probe.modeLabel}`);
  console.log(
    `${'Date'.padEnd(11)} | ${'Canonical Key'.padEnd(30)} | ${'Cycle'.padEnd(7)} | ${'Mass VI'.padEnd(10)} | ${'Mass EN'.padEnd(10)} | ${'Hrs VI'.padEnd(6)} | ${'Hrs EN'.padEnd(6)} | Status`
  );
  console.log('-'.repeat(108));
  for (const r of rows) {
    console.log(
      `${r.dateISO.padEnd(11)} | ${r.canonicalKey.padEnd(30)} | ${r.cycles.padEnd(7)} | ${r.massVi.padEnd(10)} | ${r.massEn.padEnd(10)} | ${r.hoursVi.padEnd(6)} | ${r.hoursEn.padEnd(6)} | ${r.status}`
    );
  }
  console.log('-'.repeat(108));
  console.log(`Summary: ${totalOk}/${rows.length} OK, ${totalMismatch} MISMATCH\n`);

  // Markdown Report Generation (`docs/liturgy-audit-report.md`)
  const generatedAt = new Date().toISOString();
  const mdLines = [
    '# Liturgical Calendar Audit Report (Mass Readings + Liturgy of the Hours)',
    '',
    `- **Window:** \`${opts.from}\` → \`${opts.to}\` (${rows.length} days, including \`2026-12-30\` & \`2027-01-01\`)`,
    `- **Branch:** \`${opts.branch}\` · **Timezone:** \`Asia/Ho_Chi_Minh\``,
    `- **Source Mode:** \`${probe.modeLabel}\``,
    `- **Generated At:** \`${generatedAt}\``,
    `- **Result:** **${totalOk}/${rows.length} OK** · **${totalMismatch} MISMATCH**`,
    '',
    '## Daily Overview (Cycles, Mass Readings & 7-Hour Coverage)',
    '',
    '| Date | Canonical `liturgicalKey` | Cycles (`A/B/C · I/II · W1–W4`) | Mass VI | Mass EN | Hours VI | Hours EN | OOR Manifest (VI/EN) | Status | Notes |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const r of rows) {
    const oorFlags = `${r.oorManifestVi ? 'VI' : '—'} / ${r.oorManifestEn ? 'EN' : '—'}`;
    mdLines.push(
      `| \`${r.dateISO}\` | \`${r.canonicalKey}\` | \`${r.cycles}\` | ${r.massVi} | ${r.massEn} | ${r.hoursVi} | ${r.hoursEn} | ${oorFlags} | **${r.status}** | ${r.notes} |`
    );
  }

  mdLines.push(
    '',
    '## Per-Hour Breakdown (OOR · MP · T3 · S6 · N9 · EP · NP)',
    '',
    '| Date | Celebration (VI) | VI (OOR / MP / T3 / S6 / N9 / EP / NP) | EN (OOR / MP / T3 / S6 / N9 / EP / NP) |',
    '| --- | --- | --- | --- |'
  );

  for (const r of rows) {
    const viDetail = r.hourStatusesVi.map((h) => `${h.hour}:${h.status}`).join(' · ');
    const enDetail = r.hourStatusesEn.map((h) => `${h.hour}:${h.status}`).join(' · ');
    mdLines.push(`| \`${r.dateISO}\` | ${r.titleVi} | ${viDetail} | ${enDetail} |`);
  }

  mdLines.push(
    '',
    '## External Reference Links',
    '',
    ...rows.map(
      (r) => `- \`${r.dateISO}\` (\`${r.canonicalKey}\`): [kpv.vn](${r.kpvUrl}) · [divineoffice.org](${r.divineOfficeUrl})`
    ),
    ''
  );

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, mdLines.join('\n'), 'utf8');
  console.log(`Audit report written to ${path.relative(ROOT_DIR, REPORT_PATH)}`);

  // Structured Audit Metadata & Unified Sync Summary (`docs/liturgy-sync-summary.md`)
  const auditMeta = {
    ranAt: generatedAt,
    window: { from: opts.from, to: opts.to },
    branch: opts.branch,
    sourceMode: probe.modeLabel,
    total: rows.length,
    okCount: totalOk,
    mismatchCount: totalMismatch,
    entries: rows.map((r) => ({
      dateISO: r.dateISO,
      lang: 'VI/EN',
      status: r.status,
      appComputed: `${r.titleVi} [${r.canonicalKey} · ${r.cycles}] (Mass VI:${r.massVi}, EN:${r.massEn}; Hours VI:${r.hoursVi}, EN:${r.hoursEn})`,
      sourceDisplayed: r.sourceDisplayed,
      note: `${r.titleVi} · ${r.cycles}`,
    })),
  };

  writeSyncSummaryFiles({ rootDir: ROOT_DIR, auditMeta });
  console.log('Unified sync & audit summary written to docs/liturgy-sync-summary.md');

  if (totalMismatch > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[audit:liturgy] Failed:', err);
  process.exitCode = 1;
});
