import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCanonicalLiturgicalKey,
  buildExternalLiturgyFallbackUrl,
} from './liturgical-key';
import {
  buildLectionaryLookupKeys,
  clearLectionaryCache,
  resolveLectionaryReadingsForDay,
} from './lectionary-loader';
import { UI_LABELS, uiLabel, type SupportedLang } from './i18n';

const ALL_LANGS: readonly SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function withLocalPublicFetch<T>(fn: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const cleaned = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const rel = cleaned.startsWith('/') ? cleaned.slice(1) : cleaned;
    const fullPath = path.resolve(PUBLIC_DIR, rel);
    if (fs.existsSync(fullPath)) {
      const text = fs.readFileSync(fullPath, 'utf8');
      return new Response(text, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    return new Response(`Not found: ${rel}`, { status: 404 });
  }) as typeof fetch;

  return fn().finally(() => {
    globalThis.fetch = originalFetch;
    clearLectionaryCache();
  });
}

describe('buildCanonicalLiturgicalKey', () => {
  it('resolves Christmas Octave, Nativity, Holy Family, Mary Mother of God, Epiphany, and Baptism slugs', () => {
    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-12-25',
        celebrationSlug: 'nativity-of-the-lord',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 5,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        rankCode: 'SOLEMNITY_LORD',
      }),
      'christmas-nativity'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-12-26',
        celebrationSlug: 'st-stephen',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 6,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'christmas-octave-day-2'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-12-27',
        celebrationSlug: 'holy-family',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 0,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'holy-family'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-12-30',
        celebrationSlug: 'seasonal-default',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 3,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'christmas-octave-day-6'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-01',
        celebrationSlug: 'mary-mother-of-god',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 5,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        rankCode: 'SOLEMNITY_GENERAL',
      }),
      'solemnity-mary-mother-of-god'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-02',
        celebrationSlug: 'sts-basil-gregory',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 6,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'christmas-jan-02'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-03',
        celebrationSlug: 'epiphany-of-the-lord',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 0,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'epiphany-of-the-lord'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-04',
        celebrationSlug: 'seasonal-default',
        season: 'CHRISTMAS',
        seasonWeek: 2,
        dayOfWeek: 1,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'christmas-after-epiphany-mon'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-10',
        celebrationSlug: 'baptism-of-the-lord',
        season: 'CHRISTMAS',
        seasonWeek: 2,
        dayOfWeek: 0,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'baptism-of-the-lord'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-12-23',
        celebrationSlug: 'seasonal-default',
        season: 'ADVENT',
        seasonWeek: 4,
        dayOfWeek: 3,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'advent-dec-23'
    );
  });

  it('resolves Sundays with {season}-{week}-sunday-{A|B|C} and Ordinary weekdays with year-{I|II}', () => {
    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-12-13',
        celebrationSlug: 'seasonal-default',
        season: 'ADVENT',
        seasonWeek: 3,
        dayOfWeek: 0,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'advent-3-sunday-B'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-02-22',
        celebrationSlug: 'seasonal-default',
        season: 'LENT',
        seasonWeek: 1,
        dayOfWeek: 0,
        sundayCycle: 'A',
        weekdayCycle: 'EVEN',
      }),
      'lent-1-sunday-A'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-17',
        celebrationSlug: 'seasonal-default',
        season: 'ORDINARY_1',
        seasonWeek: 2,
        dayOfWeek: 0,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'ordinary-2-sunday-B'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-01-11',
        celebrationSlug: 'seasonal-default',
        season: 'ORDINARY_1',
        seasonWeek: 1,
        dayOfWeek: 1,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'ordinary-w1-mon-year-I'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2026-06-19',
        celebrationSlug: 'seasonal-default',
        season: 'ORDINARY_2',
        seasonWeek: 11,
        dayOfWeek: 5,
        sundayCycle: 'A',
        weekdayCycle: 'EVEN',
      }),
      'ordinary-w11-fri-year-II'
    );

    assert.equal(
      buildCanonicalLiturgicalKey({
        dateISO: '2027-02-25',
        celebrationSlug: 'seasonal-default',
        season: 'LENT',
        seasonWeek: 2,
        dayOfWeek: 4,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
      }),
      'lent-w2-thu'
    );
  });

  it('places the canonical liturgical key at index 0 of buildLectionaryLookupKeys', () => {
    const keys = buildLectionaryLookupKeys({
      dateISO: '2026-12-30',
      celebrationSlug: 'seasonal-default',
      season: 'CHRISTMAS',
      seasonWeek: 1,
      dayOfWeek: 3,
      sundayCycle: 'B',
      weekdayCycle: 'ODD',
    });
    assert.equal(keys[0], 'christmas-octave-day-6');
    assert.ok(keys.includes('2026-12-30'));
  });
});

describe('resolveLectionaryReadingsForDay (static-first Mass Readings)', () => {
  it('loads 2026-12-30 and 2027-01-01 from public/data/mass-readings/vi.json and en.json, and returns null cleanly on 2027-03-10', async () => {
    await withLocalPublicFetch(async () => {
      clearLectionaryCache();

      // 2026-12-30 VI
      const dec30Vi = await resolveLectionaryReadingsForDay({
        dateISO: '2026-12-30',
        celebrationSlug: 'seasonal-default',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 3,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        includeSecondReading: false,
        lang: 'vi',
      });
      assert.ok(dec30Vi, 'Expected VI Mass readings on 2026-12-30');
      assert.equal(dec30Vi.matchedKey, 'christmas-octave-day-6');
      assert.ok(dec30Vi.readings.some((r) => r.partType === 'FIRST_READING'));
      assert.ok(dec30Vi.readings.some((r) => r.partType === 'GOSPEL'));

      // 2026-12-30 EN
      const dec30En = await resolveLectionaryReadingsForDay({
        dateISO: '2026-12-30',
        celebrationSlug: 'seasonal-default',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 3,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        includeSecondReading: false,
        lang: 'en',
      });
      assert.ok(dec30En, 'Expected EN Mass readings on 2026-12-30');
      assert.equal(dec30En.matchedKey, 'christmas-octave-day-6');
      assert.ok(dec30En.readings.some((r) => r.partType === 'FIRST_READING'));
      assert.ok(dec30En.readings.some((r) => r.partType === 'GOSPEL'));

      // 2027-01-01 VI (Solemnity of Mary, Mother of God — includes 2nd Reading)
      const jan01Vi = await resolveLectionaryReadingsForDay({
        dateISO: '2027-01-01',
        celebrationSlug: 'mary-mother-of-god',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 5,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        includeSecondReading: true,
        isFeastOrMemorial: true,
        rankCode: 'SOLEMNITY_GENERAL',
        lang: 'vi',
      });
      assert.ok(jan01Vi, 'Expected VI Mass readings on 2027-01-01');
      assert.equal(jan01Vi.matchedKey, 'solemnity-mary-mother-of-god');
      assert.ok(jan01Vi.readings.some((r) => r.partType === 'SECOND_READING'));

      // 2027-01-01 EN
      const jan01En = await resolveLectionaryReadingsForDay({
        dateISO: '2027-01-01',
        celebrationSlug: 'mary-mother-of-god',
        season: 'CHRISTMAS',
        seasonWeek: 1,
        dayOfWeek: 5,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        includeSecondReading: true,
        isFeastOrMemorial: true,
        rankCode: 'SOLEMNITY_GENERAL',
        lang: 'en',
      });
      assert.ok(jan01En, 'Expected EN Mass readings on 2027-01-01');
      assert.equal(jan01En.matchedKey, 'solemnity-mary-mother-of-god');
      assert.ok(jan01En.readings.some((r) => r.partType === 'SECOND_READING'));

      // 2027-03-10 (unpopulated Lent weekday) returns null cleanly
      const mar10Vi = await resolveLectionaryReadingsForDay({
        dateISO: '2027-03-10',
        celebrationSlug: 'seasonal-default',
        season: 'LENT',
        seasonWeek: 4,
        dayOfWeek: 3,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        includeSecondReading: false,
        lang: 'vi',
      });
      assert.equal(mar10Vi, null);

      const mar10En = await resolveLectionaryReadingsForDay({
        dateISO: '2027-03-10',
        celebrationSlug: 'seasonal-default',
        season: 'LENT',
        seasonWeek: 4,
        dayOfWeek: 3,
        sundayCycle: 'B',
        weekdayCycle: 'ODD',
        includeSecondReading: false,
        lang: 'en',
      });
      assert.equal(mar10En, null);
    });
  });
});

describe('buildExternalLiturgyFallbackUrl & 5-language UI_LABELS parity', () => {
  it('routes Vietnamese to kpv.vn and EN/FR/ES/IT to divineoffice.org', () => {
    assert.equal(
      buildExternalLiturgyFallbackUrl({ lang: 'vi', dateISO: '2026-12-30', mode: 'MASS' }),
      'https://kpv.vn/liturgy/mass-readings?date=2026-12-30'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'OFFICE_OF_READINGS',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=office_of_readings'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'MORNING_PRAYER',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=lauds'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'MIDDAY_TERCE',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=terce'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'MIDDAY_SEXT',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=sext'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'MIDDAY_NONE',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=none'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'EVENING_PRAYER_2',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=vespers'
    );
    assert.equal(
      buildExternalLiturgyFallbackUrl({
        lang: 'vi',
        dateISO: '2026-12-30',
        mode: 'HOURS',
        hour: 'NIGHT_PRAYER',
      }),
      'https://kpv.vn/liturgy/hours?date=2026-12-30&hour=compline'
    );

    for (const lang of ['en', 'fr', 'es', 'it'] as const) {
      assert.equal(
        buildExternalLiturgyFallbackUrl({ lang, dateISO: '2026-12-30', mode: 'MASS' }),
        'https://divineoffice.org/?date=20261230'
      );
      assert.equal(
        buildExternalLiturgyFallbackUrl({
          lang,
          dateISO: '2027-01-01',
          mode: 'HOURS',
          hour: 'MORNING_PRAYER',
        }),
        'https://divineoffice.org/?date=20270101'
      );
    }
  });

  it('maintains 100% 5-language UI_LABELS parity for externalOpenKpvBtn and externalOpenDivineOfficeBtn', () => {
    const viKeys = Object.keys(UI_LABELS.vi).sort();
    for (const lang of ALL_LANGS) {
      assert.deepEqual(Object.keys(UI_LABELS[lang]).sort(), viKeys);
    }
    assert.equal(uiLabel('vi', 'externalOpenKpvBtn'), 'Xem tại kpv.vn ↗');
    assert.equal(uiLabel('en', 'externalOpenKpvBtn'), 'Open on kpv.vn ↗');
    assert.equal(uiLabel('fr', 'externalOpenKpvBtn'), 'Voir sur kpv.vn ↗');
    assert.equal(uiLabel('es', 'externalOpenKpvBtn'), 'Ver en kpv.vn ↗');
    assert.equal(uiLabel('it', 'externalOpenKpvBtn'), 'Apri su kpv.vn ↗');

    assert.equal(uiLabel('vi', 'externalOpenDivineOfficeBtn'), 'Xem tại divineoffice.org ↗');
    assert.equal(uiLabel('en', 'externalOpenDivineOfficeBtn'), 'Open on divineoffice.org ↗');
    assert.equal(uiLabel('fr', 'externalOpenDivineOfficeBtn'), 'Voir sur divineoffice.org ↗');
    assert.equal(uiLabel('es', 'externalOpenDivineOfficeBtn'), 'Ver en divineoffice.org ↗');
    assert.equal(uiLabel('it', 'externalOpenDivineOfficeBtn'), 'Apri su divineoffice.org ↗');
  });

  it('provides valid 5-language static manifests under public/data/mass-readings/ and public/data/liturgy-hours/', () => {
    for (const lang of ALL_LANGS) {
      const massPath = path.resolve(PUBLIC_DIR, 'data/mass-readings', `${lang}.json`);
      const hoursPath = path.resolve(PUBLIC_DIR, 'data/liturgy-hours', `${lang}.json`);
      assert.ok(fs.existsSync(massPath), `Missing ${massPath}`);
      assert.ok(fs.existsSync(hoursPath), `Missing ${hoursPath}`);

      const massJson = JSON.parse(fs.readFileSync(massPath, 'utf8'));
      assert.equal(massJson.language, lang);
      assert.equal(massJson.schemaVersion, '1.0.0');
      assert.equal(typeof massJson.entries, 'object');

      const hoursJson = JSON.parse(fs.readFileSync(hoursPath, 'utf8'));
      assert.equal(hoursJson.language, lang);
      assert.deepEqual(hoursJson.psalterWeeks, ['W1', 'W2', 'W3', 'W4']);
      assert.equal(hoursJson.oorCycle, 'single-year');
      assert.deepEqual(hoursJson.optionalYearCycleSupport, ['I', 'II']);
      assert.deepEqual(hoursJson.gospelAntiphonSundayCycles, ['A', 'B', 'C']);
      assert.equal(hoursJson.psalmPrayerOptional, true);
    }
  });
});
