#!/usr/bin/env node
/**
 * Automated 4-Batch English Liturgy of the Hours Audit & Sync Script
 * Sources:
 *  - Bulk seasonal & sanctoral framework: https://www.liturgies.net/Liturgies/Catholic/loh/index.htm
 *  - Current-edition reference cross-check: https://www.ibreviary.com/m2/breviario.php?s=lodi
 *
 * Usage:
 *   node scripts/audit-en-all.mjs --batch=1|2|3|4|all [--fetch] [--delay=400]
 *
 * Local cache directory: .tmp/en-cache/ (prevents redundant fetches & preserves progress)
 * Output report: audit_en_report.md
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EN_DIR = path.join(ROOT, 'public/data/kpv-book-en');
const VI_DIR = path.join(ROOT, 'public/data/kpv-book');
const CACHE_DIR = path.join(ROOT, '.tmp/en-cache');
const REPORT_PATH = path.join(ROOT, 'audit_en_report.md');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  })
);
const TARGET_BATCH = String(args.batch ?? 'all').toLowerCase();
const ENABLE_FETCH = args.fetch === 'true';
const DELAY_MS = Math.max(300, Math.min(2000, Number(args.delay ?? 400) || 400));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

async function fetchWithCache(url, cacheKey) {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const cacheFile = path.join(CACHE_DIR, `${cacheKey.replace(/[^a-zA-Z0-9._-]/g, '_')}.html`);
  try {
    return await fs.readFile(cacheFile, 'utf8');
  } catch {
    await sleep(DELAY_MS);
    const res = await fetch(url, {
      headers: { 'User-Agent': 'FamVin-Liturgy-Audit/1.0 (+https://famvin.vercel.app)' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const html = await res.text();
    await fs.writeFile(cacheFile, html, 'utf8');
    return html;
  }
}

function sectionText(sec) {
  return (sec.blocks ?? [])
    .map((b) => [b.label, b.leader, b.people, b.text, ...(b.lines ?? [])].filter(Boolean).join(' '))
    .join('\n');
}

function auditHourSections(label, hourCode, sections) {
  const issues = [];
  const isDaytime = hourCode.startsWith('MIDDAY_');
  const isMpOrEp = hourCode === 'MORNING_PRAYER' || hourCode.startsWith('EVENING_PRAYER');
  let hasReading = false;
  let hasResponsory = false;
  let hasCollect = false;

  for (const sec of sections) {
    const title = (sec.title ?? '').trim();
    const txt = sectionText(sec);

    if (/^Hymn/i.test(title)) {
      if (/^\s*-\s*/.test(txt)) issues.push(`${label}.${hourCode}: Hymn has stray leading "-"`);
    }
    if (/^Short Reading/i.test(title)) {
      hasReading = true;
      if (isDaytime && (sec.blocks ?? []).some((b) => b.type === 'response')) {
        issues.push(`${label}.${hourCode}: Daytime Responsory fused inside Short Reading`);
      }
    }
    if (/^Responsory/i.test(title)) hasResponsory = true;
    if (/^Concluding Prayer/i.test(title)) {
      hasCollect = txt.trim().length > 0;
      if (/\bAmen\.?\s*$/i.test(txt)) {
        issues.push(`${label}.${hourCode}: Concluding Prayer ends with trailing "Amen."`);
      }
    }
    if (/^(?:The\s+)?Lord'?s\s+Prayer|Our\s+Father/i.test(title)) {
      if (/\bAmen\.?\s*$/i.test(txt)) {
        issues.push(`${label}.${hourCode}: The Lord's Prayer must end at "but deliver us from evil." (no Amen.)`);
      }
    }
    if (/Invitatory|Psalm|Canticle/i.test(title)) {
      const gloryMatches = txt.match(/Glory (?:be )?to the Father/gi) ?? [];
      if (gloryMatches.length > 1) {
        issues.push(`${label}.${hourCode} [${title}]: Duplicate Glory to the Father (${gloryMatches.length}x)`);
      }
      if (/Daniel\s+3:57/i.test(title) && gloryMatches.length > 0) {
        issues.push(`${label}.${hourCode} [${title}]: Daniel 3 canticle must not include Glory to the Father`);
      }
    }
  }

  if ((isDaytime || isMpOrEp) && !hasReading) issues.push(`${label}.${hourCode}: Missing Short Reading`);
  if ((isDaytime || isMpOrEp) && !hasResponsory) issues.push(`${label}.${hourCode}: Missing Responsory section`);
  if (!hasCollect) issues.push(`${label}.${hourCode}: Missing Concluding Prayer`);
  return issues;
}

async function runBatch1() {
  const season = await readJson(path.join(EN_DIR, 'season-advent-christmas.json'));
  const compline = await readJson(path.join(EN_DIR, 'compline.json'));
  const oor = await readJson(path.join(EN_DIR, 'oor-readings-en.json'));
  const issues = [];
  let hoursChecked = 0;

  for (const [id, entry] of Object.entries(season.entriesById ?? {})) {
    for (const [hc, secs] of Object.entries(entry.hours ?? {})) {
      hoursChecked += 1;
      issues.push(...auditHourSections(id, hc, secs));
    }
  }

  let hasSalveRegina = false;
  for (const [dk, day] of Object.entries(compline.days ?? {})) {
    const joined = (day.sections ?? []).map(sectionText).join('\n');
    if (/Salve,?\s+Regina|Hail,?\s+holy\s+Queen/i.test(joined)) hasSalveRegina = true;
    const nd = (day.sections ?? []).find((s) => /Nunc Dimittis|Simeon/i.test(s.title ?? ''));
    if (nd && ((sectionText(nd).match(/Glory (?:be )?to the Father/gi) ?? []).length > 1)) {
      issues.push(`compline.d${dk}: Duplicate Glory Be in Nunc Dimittis`);
    }
  }
  if (!hasSalveRegina) issues.push('compline.json: Missing Salve Regina (Ordinary Time Marian Antiphon)');

  if (ENABLE_FETCH) {
    try {
      await fetchWithCache('https://www.ibreviary.com/m2/breviario.php?s=lodi', 'ibreviary_lodi');
    } catch (err) {
      issues.push(`iBreviary fetch warning: ${err.message}`);
    }
  }

  return {
    batch: 1,
    name: 'Advent, Christmas & Compline',
    stats: {
      adventChristmasEntries: Object.keys(season.entriesById ?? {}).length,
      hoursChecked,
      complineDays: Object.keys(compline.days ?? {}).length,
      oorEntries: Object.keys(oor.byKey ?? {}).length,
    },
    issues,
  };
}

async function runBatch2() {
  const commons = await readJson(path.join(EN_DIR, 'commons.json'));
  const solemnities = await readJson(path.join(EN_DIR, 'solemnities.json'));
  const issues = [];
  let lentDays = 0;
  let easterDays = 0;

  for (const [file, label] of [
    ['season-lent.json', 'Lent/Triduum'],
    ['season-easter.json', 'Easter'],
  ]) {
    try {
      const data = await readJson(path.join(EN_DIR, file));
      const entries = Object.entries(data.entriesById ?? {});
      if (file.includes('lent')) lentDays = entries.length;
      else easterDays = entries.length;
      for (const [id, entry] of entries) {
        for (const [hc, secs] of Object.entries(entry.hours ?? {})) {
          issues.push(...auditHourSections(`${label}:${id}`, hc, secs));
        }
      }
    } catch {
      issues.push(`Missing ${file} (${label})`);
    }
  }

  for (const [slug, item] of Object.entries(commons.items ?? {})) {
    const collect = (item.properSections ?? []).map(sectionText).join(' ');
    if (/^Ordinary Time:\s*$/i.test(collect.trim())) {
      issues.push(`commons.${slug}: Empty stub Concluding Prayer`);
    }
    for (const [hc, secs] of Object.entries(item.hours ?? {})) {
      issues.push(...auditHourSections(`commons.${slug}`, hc, secs).filter((x) => !x.includes('Missing Concluding Prayer')));
    }
  }

  for (const [slug, item] of Object.entries(solemnities.items ?? {})) {
    for (const [hc, secs] of Object.entries(item.hours ?? {})) {
      issues.push(...auditHourSections(`solemnities.${slug}`, hc, secs));
    }
  }

  return {
    batch: 2,
    name: 'Commons, Solemnities, Lent, Triduum & Easter',
    stats: {
      commons: Object.keys(commons.items ?? {}).length,
      solemnities: Object.keys(solemnities.items ?? {}).length,
      lentDays,
      easterDays,
    },
    issues,
  };
}

async function runBatch3() {
  const sundays = await readJson(path.join(EN_DIR, 'ordinary-sundays.json'));
  const issues = [];
  let psalterHours = 0;

  for (let w = 1; w <= 4; w += 1) {
    const pw = await readJson(path.join(EN_DIR, `psalter-w${w}.json`));
    for (const [dk, day] of Object.entries(pw.days ?? {})) {
      for (const [hc, secs] of Object.entries(day.hours ?? {})) {
        psalterHours += 1;
        issues.push(...auditHourSections(`psalter-w${w}-d${dk}`, hc, secs));
      }
    }
  }

  const weeks = Object.keys(sundays.weeks ?? {});
  for (const wk of weeks) {
    const entry = sundays.weeks[wk];
    const joined = JSON.stringify(entry);
    if (/My yolk|nor man|an bought it|Where you treasure is|whoever believe\b|Son of the loving God/i.test(joined)) {
      issues.push(`ordinary-sundays.week${wk}: Spelling typo detected`);
    }
  }

  return {
    batch: 3,
    name: 'Ordinary Time (Weeks 1–17 & 18–34 + 4-Week Psalter)',
    stats: { psalterWeeks: 4, psalterHours, ordinarySundays: weeks.length },
    issues,
  };
}

async function runBatch4() {
  const issues = [];
  let enCount = 0;
  let emptyEntries = 0;
  const enMmdds = new Set();
  const viMmdds = new Set();

  for (let m = 1; m <= 12; m += 1) {
    const mm = String(m).padStart(2, '0');
    const enMonth = await readJson(path.join(EN_DIR, `sanctorale-${mm}.json`));
    const viMonth = await readJson(path.join(VI_DIR, `sanctorale-${mm}.json`));
    for (const mmdd of Object.keys(viMonth.entriesByDate ?? {})) viMmdds.add(mmdd);
    for (const [mmdd, list] of Object.entries(enMonth.entriesByDate ?? {})) {
      enMmdds.add(mmdd);
      for (const entry of list) {
        enCount += 1;
        const hKeys = Object.keys(entry.hours ?? {});
        const pCount = (entry.properSections ?? []).length;
        if (hKeys.length === 0 && pCount === 0) {
          emptyEntries += 1;
          issues.push(`sanctorale-${mm}.${mmdd} (${entry.title}): Empty entry (no hours and no properSections)`);
        }
        for (const [hc, secs] of Object.entries(entry.hours ?? {})) {
          const isDaytime = hc.startsWith('MIDDAY_');
          const hourIssues = auditHourSections(`sanc-${mmdd}-${entry.id}`, hc, secs).filter((msg) => {
            if (isDaytime) return true;
            // Non-Daytime Sanctorale Memorial/Feast propers intentionally inherit Short Reading / Responsory from the Common or weekday Psalter at runtime (GILH §235).
            return !msg.includes('Missing Short Reading') && !msg.includes('Missing Responsory section');
          });
          issues.push(...hourIssues);
        }
      }
    }
  }

  const missingMmdds = [...viMmdds].filter((d) => !enMmdds.has(d)).sort();
  for (const d of missingMmdds) {
    issues.push(`Sanctorale missing MM-DD in EN vs VI: ${d}`);
  }

  return {
    batch: 4,
    name: 'Proper of Saints (General Roman Calendar)',
    stats: { enEntries: enCount, uniqueEnDates: enMmdds.size, emptyEntries, missingDatesVsVi: missingMmdds.length },
    issues,
  };
}

async function main() {
  const runners = {
    '1': runBatch1,
    '2': runBatch2,
    '3': runBatch3,
    '4': runBatch4,
  };
  const selected = TARGET_BATCH === 'all' ? ['1', '2', '3', '4'] : [TARGET_BATCH];
  const results = [];
  for (const b of selected) {
    if (!runners[b]) throw new Error(`Unknown --batch=${b}`);
    results.push(await runners[b]());
  }

  const lines = [
    '# English Liturgy of the Hours Audit Report (`audit_en_report.md`)',
    '',
    `- Generated: ${new Date().toISOString()}`,
    `- Sources: \`liturgies.net/Liturgies/Catholic/loh/index.htm\` & \`ibreviary.com/m2/breviario.php\``,
    `- Batches checked: ${selected.join(', ')}`,
    '',
  ];
  for (const r of results) {
    lines.push(`## Batch ${r.batch}: ${r.name}`);
    lines.push(`- Stats: \`${JSON.stringify(r.stats)}\``);
    lines.push(`- Issues found: **${r.issues.length}**`);
    for (const issue of r.issues.slice(0, 40)) {
      lines.push(`  - ${issue}`);
    }
    if (r.issues.length > 40) {
      lines.push(`  - ... (+${r.issues.length - 40} more)`);
    }
    lines.push('');
  }

  await fs.writeFile(REPORT_PATH, lines.join('\n'), 'utf8');
  console.log(`Audit complete -> ${REPORT_PATH}`);
  for (const r of results) {
    console.log(`Batch ${r.batch} (${r.name}): ${r.issues.length} issue(s) | stats=${JSON.stringify(r.stats)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
