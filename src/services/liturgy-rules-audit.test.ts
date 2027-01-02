import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  assembleEnglishLiturgicalHour,
  assembleLiturgicalHour,
} from '../engine/liturgical-hour-assembler';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_HOURS_CONTENT,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
} from '../lib/kpv-book-loader';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from './data-schema-version';
import { DEFAULT_LOGO_URL } from './branding';
import type { HourSectionItem } from '../types/liturgy';

async function collectJsonFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectJsonFiles(fullPath)));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function installFsFetch(): { restore: () => void } {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const match = urlStr.match(/\/data\/(.+?)(?:\?.*)?$/);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    const filePath = path.resolve(process.cwd(), 'public/data', match[1]);
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      return new Response(raw, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  }) as typeof fetch;

  return {
    restore: () => {
      globalThis.fetch = originalFetch;
      clearKpvBookMemoryCache();
      clearKpvBookEnMemoryCache();
    },
  };
}

function resolveDay(
  dateISO: string,
  languageCode: 'vi' | 'en',
  branchCode: 'CM' | 'DC' | 'DIOCESAN' = 'CM',
  timeHHMM = '08:00'
) {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode,
  });
}

function getSectionText(sec: HourSectionItem | undefined, lang: 'en' | 'vi'): string {
  if (!sec) return '';
  return (sec.blocksByLang?.[lang] ?? [])
    .map((b) =>
      [b.label, b.text, b.leader, b.people, ...(b.lines ?? [])]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n');
}

interface RawBookBlock {
  type?: string;
  role?: string;
  stanza?: number;
  lines?: string[];
  text?: string;
}

interface RawBookSection {
  id?: string;
  type?: string;
  title?: string;
  blocks?: RawBookBlock[];
}

interface RawBookEntry {
  hours?: Record<string, RawBookSection[]>;
}

const ORDINARY_TIME_FORBIDDEN_HYMN_OPENERS = [
  /^I sing the mighty power of God/i,
  /^Now fades all earthly splendor/i,
  /^Strength of high heaven/i,
  /^Day is done/i,
  /^All creatures/i,
  /^O worship the King/i,
  /^O God of light/i,
  /^Let all things now living/i,
  /^We turn to you/i,
  /^Father we thank Thee/i,
];

test('1. Every JSON file under public/data/ parses cleanly and public/data/version.json has valid { version, updatedAt, files }', async () => {
  const dataRoot = path.resolve(process.cwd(), 'public/data');
  const jsonFiles = await collectJsonFiles(dataRoot);
  assert.ok(jsonFiles.length >= 20, `Expected at least 20 JSON files under public/data/, found ${jsonFiles.length}`);

  const invalidFiles: string[] = [];
  for (const filePath of jsonFiles) {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      JSON.parse(raw);
    } catch (err) {
      invalidFiles.push(`${path.relative(process.cwd(), filePath)}: ${(err as Error).message}`);
    }
  }
  assert.deepEqual(invalidFiles, [], `Invalid JSON files found:\n${invalidFiles.join('\n')}`);

  const versionRaw = await fs.readFile(path.join(dataRoot, 'version.json'), 'utf8');
  const versionJson = JSON.parse(versionRaw) as {
    version?: unknown;
    updatedAt?: unknown;
    files?: Record<string, unknown>;
  };

  assert.equal(typeof versionJson.version, 'string', 'version.json.version must be a string');
  assert.ok((versionJson.version as string).trim().length > 0, 'version.json.version must be non-empty');
  assert.equal(typeof versionJson.updatedAt, 'string', 'version.json.updatedAt must be an ISO string');
  assert.ok(
    !Number.isNaN(Date.parse(versionJson.updatedAt as string)),
    `version.json.updatedAt must be a valid timestamp, got ${String(versionJson.updatedAt)}`
  );
  assert.ok(
    versionJson.files && typeof versionJson.files === 'object' && !Array.isArray(versionJson.files),
    'version.json.files must be an object'
  );
  assert.ok(Object.keys(versionJson.files).length > 0, 'version.json.files must be non-empty');

  // Guardrail constants untouched
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
  assert.equal(DEFAULT_LOGO_URL, '/logo-sv.png');
});

test('2. Zero liturgies.net title-menu hymns and zero lowercase-start truncated hymns across EN book JSON files', async () => {
  const enBookDir = path.resolve(process.cwd(), 'public/data/kpv-book-en');
  const filesToAudit = [
    'season-advent-christmas.json',
    'season-lent.json',
    'season-easter.json',
    'commons.json',
    'psalter-w1.json',
    'psalter-w2.json',
    'psalter-w3.json',
    'psalter-w4.json',
  ];

  let totalHymnsAudited = 0;
  const violations: string[] = [];

  for (const fileName of filesToAudit) {
    const filePath = path.join(enBookDir, fileName);
    const raw = await fs.readFile(filePath, 'utf8');

    if (/From Heaven high I come to you/i.test(raw)) {
      violations.push(`${fileName}: contains liturgies.net menu string "From Heaven high I come to you"`);
    }
    if (/Go tell it on the mountain/i.test(raw)) {
      violations.push(`${fileName}: contains liturgies.net menu string "Go tell it on the mountain"`);
    }

    const parsed = JSON.parse(raw) as {
      entriesById?: Record<string, RawBookEntry>;
      items?: Record<string, RawBookEntry>;
      days?: Record<string, RawBookEntry>;
    };
    const container = parsed.entriesById ?? parsed.items ?? parsed.days ?? {};

    for (const [entryKey, entry] of Object.entries(container)) {
      const hours = entry?.hours;
      if (!hours || typeof hours !== 'object') continue;
      for (const [hourKey, sections] of Object.entries(hours)) {
        if (!Array.isArray(sections)) continue;
        for (const sec of sections) {
          const isHymn = sec?.type === 'hymn' || /^Hymn$/i.test((sec?.title ?? '').trim());
          if (!isHymn) continue;
          totalHymnsAudited += 1;

          const verseBlocks = (sec.blocks ?? []).filter(
            (b) => b?.type === 'verse' && Array.isArray(b.lines) && b.lines.length > 0
          );
          if (verseBlocks.length === 0) continue;

          const firstLine = String(verseBlocks[0].lines?.[0] ?? '').trim();
          if (/^[a-z]/.test(firstLine)) {
            violations.push(
              `${fileName} -> ${entryKey}.${hourKey}: lowercase-start truncated first hymn line "${firstLine}"`
            );
          }
        }
      }
    }
  }

  assert.ok(totalHymnsAudited >= 200, `Expected >= 200 Hymn sections audited, got ${totalHymnsAudited}`);
  assert.deepEqual(violations, [], `Hymn guardrail violations:\n${violations.join('\n')}`);
});

test('3. christmas-after-epiphany-d1..d6 Morning & Evening Prayer hymns use canonical Christmas/Epiphany hymns (never Ordinary Time hymns)', async () => {
  const filePath = path.resolve(process.cwd(), 'public/data/kpv-book-en/season-advent-christmas.json');
  const parsed = JSON.parse(await fs.readFile(filePath, 'utf8')) as {
    entriesById: Record<string, RawBookEntry>;
  };

  const expectedByDay: Record<string, { MORNING_PRAYER: RegExp; EVENING_PRAYER_2?: RegExp }> = {
    'christmas-after-epiphany-d1': {
      MORNING_PRAYER: /^Brightest and best of the sons of the morning/i,
      EVENING_PRAYER_2: /^As with gladness, men of old/i,
    },
    'christmas-after-epiphany-d2': {
      MORNING_PRAYER: /^O come, all ye faithful, joyful and triumphant/i,
      EVENING_PRAYER_2: /^Of the Father's love begotten/i,
    },
    'christmas-after-epiphany-d3': {
      MORNING_PRAYER: /^Brightest and best of the sons of the morning/i,
      EVENING_PRAYER_2: /^As with gladness, men of old/i,
    },
    'christmas-after-epiphany-d4': {
      MORNING_PRAYER: /^O come, all ye faithful, joyful and triumphant/i,
      EVENING_PRAYER_2: /^Of the Father's love begotten/i,
    },
    'christmas-after-epiphany-d5': {
      MORNING_PRAYER: /^Brightest and best of the sons of the morning/i,
      EVENING_PRAYER_2: /^As with gladness, men of old/i,
    },
    'christmas-after-epiphany-d6': {
      MORNING_PRAYER: /^O come, all ye faithful, joyful and triumphant/i,
    },
  };

  const allowedOpeners = [
    /^Brightest and best/i,
    /^O come, all ye faithful/i,
    /^As with gladness/i,
    /^Of the Father's love begotten/i,
  ];

  for (const [entryId, hourExpectations] of Object.entries(expectedByDay)) {
    const entry = parsed.entriesById[entryId];
    assert.ok(entry, `Missing entry ${entryId}`);

    for (const [hourKey, expectedPattern] of Object.entries(hourExpectations)) {
      const sections = entry.hours?.[hourKey];
      assert.ok(Array.isArray(sections), `Missing ${entryId}.${hourKey}`);
      const hymnSec = sections.find((s) => s.type === 'hymn' || /^Hymn$/i.test((s.title ?? '').trim()));
      assert.ok(hymnSec, `Missing Hymn section on ${entryId}.${hourKey}`);

      const blocks = hymnSec.blocks ?? [];
      assert.ok(blocks.length >= 4, `${entryId}.${hourKey} Hymn must have >= 4 full stanzas, got ${blocks.length}`);
      blocks.forEach((b, idx) => {
        assert.equal(b.type, 'verse', `${entryId}.${hourKey} stanza ${idx + 1} must have type="verse"`);
        assert.equal(b.role, 'ALL', `${entryId}.${hourKey} stanza ${idx + 1} must have role="ALL"`);
        assert.equal(b.stanza, idx + 1, `${entryId}.${hourKey} stanza numbering must be 1..N`);
        assert.ok(Array.isArray(b.lines) && b.lines.length >= 4, `${entryId}.${hourKey} stanza ${idx + 1} must have full lines`);
      });

      const firstLine = String(blocks[0].lines?.[0] ?? '').trim();
      assert.match(firstLine, expectedPattern, `${entryId}.${hourKey} unexpected Hymn opener: "${firstLine}"`);
      assert.equal(
        allowedOpeners.some((re) => re.test(firstLine)),
        true,
        `${entryId}.${hourKey} must start with an approved Christmas/Epiphany hymn`
      );
      for (const forbidden of ORDINARY_TIME_FORBIDDEN_HYMN_OPENERS) {
        assert.equal(
          forbidden.test(firstLine),
          false,
          `${entryId}.${hourKey} must NOT use Ordinary Time hymn "${firstLine}"`
        );
      }
    }
  }
});

test('4. 2027-01-02 EN Memorial & 2026-09-27 / 2027-09-27 VI CM Solemnity pass liturgical rank, hymn, and psalmody rules', async () => {
  const { restore } = installFsFetch();
  try {
    // 4a. 2027-01-02 EN Memorial (Sts. Basil & Gregory)
    const jan02Day = resolveDay('2027-01-02', 'en', 'CM');
    const jan02Mp = await assembleEnglishLiturgicalHour(jan02Day, 'MORNING_PRAYER');
    assert.ok(jan02Mp, '2027-01-02 EN MORNING_PRAYER must resolve');
    const mpHymnSec = jan02Mp.sections.find((s) => /^Hymn$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(mpHymnSec, 'Missing Hymn on 2027-01-02 EN MORNING_PRAYER');
    const mpHymnFirstLine = (mpHymnSec.blocksByLang?.en ?? []).find((b) => b.type === 'verse')?.lines?.[0]?.trim() ?? '';
    assert.match(
      mpHymnFirstLine,
      /^Jesus, our Teacher, loving Lord and Master/i,
      `Expected 2027-01-02 EN Morning Prayer Hymn to start with "Jesus, our Teacher, loving Lord and Master", got "${mpHymnFirstLine}"`
    );

    const jan02Oor = await assembleEnglishLiturgicalHour(jan02Day, 'OFFICE_OF_READINGS');
    assert.ok(jan02Oor, '2027-01-02 EN OFFICE_OF_READINGS must resolve');
    const oorHymnSec = jan02Oor.sections.find((s) => /^Hymn$/i.test((s.titleByLang?.en ?? '').trim()));
    assert.ok(oorHymnSec, 'Missing Hymn on 2027-01-02 EN OFFICE_OF_READINGS');
    const oorHymnText = getSectionText(oorHymnSec, 'en').trim();
    assert.match(
      oorHymnText,
      /^O God, our help in ages past/i,
      `Expected 2027-01-02 EN OOR Hymn to start with "O God, our help in ages past", got "${oorHymnText.slice(0, 60)}"`
    );

    const oorPsalmTitles = jan02Oor.sections
      .filter((s) => /^Psalmody\s*·/i.test((s.titleByLang?.en ?? '').trim()))
      .map((s) => (s.titleByLang?.en ?? '').trim());
    assert.deepEqual(oorPsalmTitles, [
      'Psalmody · Psalm 105 (Part I)',
      'Psalmody · Psalm 105 (Part II)',
      'Psalmody · Psalm 105 (Part III)',
    ]);

    // 4b. 2026-09-27 & 2027-09-27 VI CM Solemnity (St. Vincent de Paul)
    assert.equal(
      INITIAL_HOURS_CONTENT['st-vincent-de-paul'],
      undefined,
      'INITIAL_HOURS_CONTENT must not carry legacy svp-mp-1 stub'
    );

    for (const dateISO of ['2026-09-27', '2027-09-27'] as const) {
      const day = resolveDay(dateISO, 'vi', 'CM');
      assert.equal(day.primaryCelebration.slug, 'st-vincent-de-paul');
      assert.equal(day.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

      const mp = await assembleLiturgicalHour(day, 'MORNING_PRAYER');
      assert.ok(mp, `${dateISO} VI CM Morning Prayer must resolve`);
      const mpTitles = mp.sections.map((s) => s.titleByLang.vi);
      assert.ok(mpTitles.some((t) => /Tv\s*62\b/i.test(t)), `${dateISO} MP must include Tv 62`);
      assert.ok(mpTitles.some((t) => /Tc\s*Đn\s*3/i.test(t)), `${dateISO} MP must include Tc Đn 3`);
      assert.ok(mpTitles.some((t) => /Tv\s*149\b/i.test(t)), `${dateISO} MP must include Tv 149`);
      assert.equal(mp.sections.some((s) => s.id === 'svp-mp-1'), false, `${dateISO} MP must never use svp-mp-1 stub`);

      const sext = await assembleLiturgicalHour(day, 'MIDDAY_SEXT');
      assert.ok(sext, `${dateISO} VI CM Midday Sext must resolve`);
      const sextTitles = sext.sections.map((s) => s.titleByLang.vi);
      const hasSextGradual =
        sextTitles.some((t) => /Tv\s*122\b/i.test(t)) &&
        sextTitles.some((t) => /Tv\s*123\b/i.test(t)) &&
        sextTitles.some((t) => /Tv\s*124\b/i.test(t));
      const hasSextSundayW1 = sextTitles.some((t) => /Tv\s*118\b|Tv\s*119\b/i.test(t));
      assert.ok(
        hasSextGradual || hasSextSundayW1,
        `${dateISO} Sext must use Gradual/Complementary Tv 122–124 or Sunday W1; got ${sextTitles.join(' | ')}`
      );

      const none = await assembleLiturgicalHour(day, 'MIDDAY_NONE');
      assert.ok(none, `${dateISO} VI CM Midday None must resolve`);
      const noneTitles = none.sections.map((s) => s.titleByLang.vi);
      const hasNoneGradual =
        noneTitles.some((t) => /Tv\s*125\b/i.test(t)) &&
        noneTitles.some((t) => /Tv\s*126\b/i.test(t)) &&
        noneTitles.some((t) => /Tv\s*127\b/i.test(t));
      const hasNoneSundayW1 = noneTitles.some((t) => /Tv\s*118\b|Tv\s*119\b/i.test(t));
      assert.ok(
        hasNoneGradual || hasNoneSundayW1,
        `${dateISO} None must use Gradual/Complementary Tv 125–127 or Sunday W1; got ${noneTitles.join(' | ')}`
      );
    }
  } finally {
    restore();
  }
});

test('5. docs/LITURGY_RULES.md exists and documents all 4 permanent reference sections and guardrails', async () => {
  const docPath = path.resolve(process.cwd(), 'docs/LITURGY_RULES.md');
  const content = await fs.readFile(docPath, 'utf8');
  assert.ok(content.length > 1000, 'docs/LITURGY_RULES.md must be non-trivial');

  // Section 1: Liturgical Rank & Psalmody Matrix
  assert.match(content, /Liturgical Rank & Psalmody Matrix/i);
  assert.match(content, /MEMORIAL_FULL/);
  assert.match(content, /MEMORIAL_COMMEMORATION/);
  assert.match(content, /FEAST_SAINT/);
  assert.match(content, /SOLEMNITY/);
  assert.match(content, /FEAST_LORD/);

  // Section 2: Canonical Cycle Rules
  assert.match(content, /Canonical Cycle Rules/i);
  assert.match(content, /yearCycle\?: 'I' \| 'II'/);

  // Section 3: Authoritative Sources, Zero-Firestore Static Sync & GitHub Actions
  assert.match(content, /Authoritative Sources, Zero-Firestore Static Sync & GitHub Actions/i);
  assert.match(content, /version\.json/);
  assert.match(content, /17 19 \* \* 2/);
  assert.match(content, /17 19 \* \* 5/);
  assert.match(content, /@17130081NguyenThanhHung/);

  // Section 4: Permanent Anti-Regression Guardrails
  assert.match(content, /Permanent Anti-Regression Guardrails/i);
  assert.match(content, /liturgies\.net/i);
  assert.match(content, /svp-mp-1/);
  assert.match(content, /docs\/workflows\//);
});
