import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  getEnglishKpvUnavailableNotice,
  loadEnCommons,
  loadEnOrdinaryRites,
  loadEnOrdinarySundays,
  loadEnPsalterWeek,
  loadEnSanctoraleMonth,
  loadEnSolemnities,
  loadKpvEnIndex,
  mergeBilingualViAndEnHourSections,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';
import { assembleEnglishLiturgicalHour } from '../engine/liturgical-hour-assembler';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  applyMorningEveningFixedRitesToHourItems,
  OUR_FATHER_SECTION_ID,
} from '../data/morning-evening-fixed-rites';
import { applyMiddaySupplementsToHourItems } from '../data/hour-supplements';
import type { HourSectionItem, LiturgicalHourType } from '../types/liturgy';

function installFsFetchForKpvViAndEn(): { restore: () => void; fetchedUrls: string[] } {
  const originalFetch = globalThis.fetch;
  const fetchedUrls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    fetchedUrls.push(urlStr);
    const match = urlStr.match(/\/data\/(kpv-book(?:-en)?)\/(.+)$/);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    const filePath = path.resolve(process.cwd(), 'public/data', match[1], match[2]);
    const raw = await fs.readFile(filePath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  return {
    fetchedUrls,
    restore: () => {
      globalThis.fetch = originalFetch;
      clearKpvBookMemoryCache();
      clearKpvBookEnMemoryCache();
    },
  };
}

function resolveDay(dateISO: string, timeHHMM = '08:00', branchCode = 'CM') {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'en',
  });
}

function flattenEnText(sections: HourSectionItem[]): string {
  return sections
    .map((sec) => {
      const title = sec.titleByLang?.en ?? '';
      const blocks = (sec.blocksByLang?.en ?? [])
        .map((b) => [b.label, b.text, b.leader, b.people, ...(b.lines ?? [])].filter(Boolean).join(' '))
        .join(' ');
      return `${title}\n${blocks}`;
    })
    .join('\n');
}

test('English KPV loaders read strictly from /data/kpv-book-en/ with isolated cache namespace', async () => {
  const { restore, fetchedUrls } = installFsFetchForKpvViAndEn();
  try {
    const [index, w1, commons, solemnities, sep, sundays, rites] = await Promise.all([
      loadKpvEnIndex(),
      loadEnPsalterWeek(1),
      loadEnCommons(),
      loadEnSolemnities(),
      loadEnSanctoraleMonth(9),
      loadEnOrdinarySundays(),
      loadEnOrdinaryRites(),
    ]);

    assert.equal(index.lang, 'en');
    assert.equal(w1.psalterWeek, 1);
    assert.ok(commons.items.DUC_MARIA);
    assert.ok(solemnities.items.CHUA_BA_NGOI);
    assert.ok(solemnities.items.CAU_CHO_TIN_HUU);
    assert.ok(sep.entriesByDate['09-27']);
    assert.ok(sundays.weeks['16']);
    assert.ok((rites.benedictus?.blocks.length ?? 0) >= 3);
    assert.ok((rites.magnificat?.blocks.length ?? 0) >= 3);

    // Every single request must target /data/kpv-book-en/ and never touch /data/kpv-book/
    assert.ok(fetchedUrls.length >= 7);
    assert.ok(fetchedUrls.every((u) => u.startsWith('/data/kpv-book-en/')));

    // Second calls hit jsonCacheEn (no extra fetches)
    const countBeforeCacheHit = fetchedUrls.length;
    await loadEnPsalterWeek(1);
    await loadEnOrdinarySundays();
    assert.equal(fetchedUrls.length, countBeforeCacheHit);

    // Clearing EN cache forces re-fetch of EN without affecting VI cache
    clearKpvBookEnMemoryCache();
    await loadEnPsalterWeek(1);
    assert.equal(fetchedUrls.length, countBeforeCacheHit + 1);
  } finally {
    restore();
  }
});

test('Ordinary Time Sunday (Weeks 1–34) injects exact antiphons & concluding prayer from ordinary-sundays.json with zero placeholders', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    // 2026-07-19 = 16th Sunday in Ordinary Time (Psalter Week 4)
    const day = resolveDay('2026-07-19', '08:00');
    assert.equal(day.season, 'ORDINARY_2');
    assert.equal(day.seasonWeek, 16);

    const sundays = await loadEnOrdinarySundays();
    const week16 = sundays.weeks['16'];
    assert.ok(week16);

    const hoursToCheck: Array<{
      hour: LiturgicalHourType;
      expectedAntiphon?: string;
    }> = [
      { hour: 'EVENING_PRAYER_1', expectedAntiphon: week16.evening1Antiphon },
      { hour: 'MORNING_PRAYER', expectedAntiphon: week16.morningAntiphon },
      { hour: 'MIDDAY_SEXT' },
      { hour: 'EVENING_PRAYER_2', expectedAntiphon: week16.evening2Antiphon },
    ];

    for (const { hour, expectedAntiphon } of hoursToCheck) {
      const resolved = await assembleEnglishLiturgicalHour(day, hour);
      assert.ok(resolved, `Expected English resolution for Sunday ${hour}`);
      assert.ok(resolved.sections.length >= 5, `Expected full English hour for Sunday ${hour}`);

      const text = flattenEnText(resolved.sections);
      assert.equal(
        /Proper Sunday (?:Canticle Antiphon|Concluding Prayer)/i.test(text),
        false,
        `Placeholder rubric must be replaced in Sunday ${hour}`
      );
      assert.ok(week16.concludingPrayer, 'Expected Week 16 concluding prayer in ordinary-sundays.json');
      assert.ok(
        text.includes(week16.concludingPrayer.slice(0, 40)),
        `Expected Week 16 Concluding Prayer in Sunday ${hour}`
      );
      if (expectedAntiphon) {
        assert.ok(
          text.includes(expectedAntiphon.slice(0, 35)),
          `Expected Week 16 proper antiphon in Sunday ${hour}`
        );
      }
    }

    // Verify Morning Prayer + Fixed Rites produces exactly 1 interactive Our Father (no duplicate "The Lord's Prayer")
    const morning = await assembleEnglishLiturgicalHour(day, 'MORNING_PRAYER');
    assert.ok(morning);
    const withFixed = applyMorningEveningFixedRitesToHourItems(morning.sections, 'MORNING_PRAYER');
    const ourFatherCount = withFixed.sections.filter(
      (s) => s.id === OUR_FATHER_SECTION_ID || /Lord['’]s Prayer|Our Father/i.test(s.titleByLang?.en ?? '')
    ).length;
    assert.equal(ourFatherCount, 1);

    // Verify Midday Sext preserves English-only verbatim hymn & does not inject Vietnamese title
    const sext = await assembleEnglishLiturgicalHour(day, 'MIDDAY_SEXT');
    assert.ok(sext);
    const withMidday = applyMiddaySupplementsToHourItems(sext.sections, 'MIDDAY_SEXT', 'ORDINARY_2');
    const hymnSec = withMidday.find((s) => /Hymn/i.test(s.titleByLang?.en ?? ''));
    assert.ok(hymnSec?.blocksByLang?.en?.length);
    assert.equal(hymnSec?.titleByLang?.vi, undefined);
  } finally {
    restore();
  }
});

test('Ordinary Time weekday Psalter loads complete English Morning, Midday, and Evening Prayers', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    // 2026-07-15 = Wednesday Week 15 in Ordinary Time (seasonal weekday option)
    const day = resolveDay('2026-07-15', '08:00');
    const seasonalOpt = day.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY') ?? null;

    for (const hour of ['MORNING_PRAYER', 'MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE', 'EVENING_PRAYER_2'] as const) {
      const resolved = await assembleEnglishLiturgicalHour(day, hour, seasonalOpt);
      assert.ok(resolved, `Expected English weekday Psalter for ${hour}`);
      assert.ok(resolved.sections.length >= 6, `Expected full sections for weekday ${hour}`);
      const allText = flattenEnText(resolved.sections);
      assert.ok(allText.length > 400, `Expected full English liturgical text for ${hour}`);
    }
  } finally {
    restore();
  }
});

test('Sanctorale Memorial merge for 09-27 (St. Vincent de Paul) merges Benedictus/Magnificat & Concluding Prayer into full base hour', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    // 2027-09-27 = Monday (St. Vincent de Paul — Solemnity in CM, Memorial in General Roman)
    const day = resolveDay('2027-09-27', '08:00', 'DIOCESAN');
    const morning = await resolveEnglishKpvHourSections({
      resolvedDay: day,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: 'Saint Vincent de Paul, Priest',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 27,
    });
    assert.ok(morning);
    assert.ok(
      morning.sections.length >= 8,
      `Expected full merged Morning Prayer (>= 8 sections), got ${morning.sections.length}`
    );

    const morningText = flattenEnText(morning.sections);
    assert.match(morningText, /Vincent consoled the sorrowful/i);
    assert.match(morningText, /O God, who for the relief of the poor/i);
    assert.match(morningText, /Blessed be the Lord, the God of Israel/i);
    assert.match(morningText, /Psalm\s+\d+/i);

    const evening = await resolveEnglishKpvHourSections({
      resolvedDay: day,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: 'Saint Vincent de Paul, Priest',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 27,
    });
    assert.ok(evening);
    assert.ok(evening.sections.length >= 8);
    const eveningText = flattenEnText(evening.sections);
    assert.match(eveningText, /Whatever you do for the least of my brothers/i);
    assert.match(eveningText, /O God, who for the relief of the poor/i);
    assert.match(eveningText, /My soul proclaims the greatness of the Lord/i);

    // Also verify 09-30 (St. Jerome — empty `hours: {}` + properSections Concluding Prayer) merges cleanly
    const jeromeDay = resolveDay('2026-09-30', '08:00', 'DIOCESAN');
    const jeromeMorning = await resolveEnglishKpvHourSections({
      resolvedDay: jeromeDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'st-jerome',
      displayedTitle: 'Saint Jerome, Priest and Doctor of the Church',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 30,
    });
    assert.ok(jeromeMorning);
    assert.ok(jeromeMorning.sections.length >= 8);
    assert.match(flattenEnText(jeromeMorning.sections), /(?:Saint|St\.)\s+Jerome/i);
  } finally {
    restore();
  }
});

test('Solemnities & Office for the Dead resolve from kpv-book-en/solemnities.json with hydrated psalm verses', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const trinityDay = resolveDay('2026-05-31', '08:00');
    const trinityMorning = await resolveEnglishKpvHourSections({
      resolvedDay: trinityDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'most-holy-trinity',
      displayedTitle: 'The Most Holy Trinity',
      displayedRankCode: 'SOLEMNITY_LORD',
      isSeasonalOption: false,
    });
    assert.ok(trinityMorning);
    assert.ok(trinityMorning.sections.length >= 8);
    const trinityText = flattenEnText(trinityMorning.sections);
    assert.match(trinityText, /Trinity|Father, Son, and Holy Spirit/i);
    assert.match(trinityText, /Psalm 63/i);

    const allSoulsDay = resolveDay('2026-11-02', '08:00');
    const allSoulsEvening = await resolveEnglishKpvHourSections({
      resolvedDay: allSoulsDay,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'all-souls',
      displayedTitle: 'All Souls',
      displayedRankCode: 'SOLEMNITY_GENERAL',
      isSeasonalOption: false,
      sourceMonth: 11,
      sourceDay: 2,
    });
    assert.ok(allSoulsEvening);
    assert.ok(allSoulsEvening.sections.length >= 6);
    assert.match(allSoulsEvening.sourceLabel, /Office for the Dead/i);
  } finally {
    restore();
  }
});

test('Common of Saints lookup works for Ordinary Time Vincentian memorials without a Roman Sanctorale entry', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    // 2026-09-09 = Bl. Frédéric Ozanam (not in Roman sanctorale-09.json -> uses Common + Weekday Psalter)
    const ozanamDay = resolveDay('2026-09-09', '08:00', 'CM');
    const resolved = await resolveEnglishKpvHourSections({
      resolvedDay: ozanamDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'bl-frederic-ozanam',
      displayedTitle: 'Chân phước Frêđêricô Ôzanam, giáo dân',
      displayedRankCode: 'MEMORIAL_PROPER',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 9,
    });
    assert.ok(resolved);
    assert.ok(resolved.sections.length >= 8);
    assert.match(resolved.sourceLabel, /Common/i);
    const text = flattenEnText(resolved.sections);
    assert.match(text, /Psalm\s+\d+/i);
    assert.match(text, /Canticle of Zechariah|Benedictus/i);
  } finally {
    restore();
  }
});

test('Bilingual VI + EN slot alignment pairs real Vietnamese and English sections cleanly without altering VI', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const day = resolveDay('2026-07-19', '08:00');
    const viRes = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: day.primaryCelebration.slug,
      displayedTitle: day.primaryCelebration.title,
      displayedRankCode: day.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    const enRes = await resolveEnglishKpvHourSections({
      resolvedDay: day,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: day.primaryCelebration.slug,
      displayedTitle: day.primaryCelebration.title,
      displayedRankCode: day.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(viRes && enRes);

    const viBefore = JSON.stringify(viRes.sections);
    const bilingualViPrimary = mergeBilingualViAndEnHourSections(viRes.sections, enRes.sections, 'vi');
    const bilingualEnPrimary = mergeBilingualViAndEnHourSections(viRes.sections, enRes.sections, 'en');

    // Vietnamese original sections must remain 100% unaltered
    assert.equal(JSON.stringify(viRes.sections), viBefore);

    // Paired sections must have BOTH vi and en on key slots (Hymn, Psalms, Reading, Responsory, Gospel Canticle, Intercessions, Collect)
    const pairedBothCountVi = bilingualViPrimary.filter(
      (s) => Boolean(s.blocksByLang?.vi?.length && s.blocksByLang?.en?.length)
    ).length;
    const pairedBothCountEn = bilingualEnPrimary.filter(
      (s) => Boolean(s.blocksByLang?.vi?.length && s.blocksByLang?.en?.length)
    ).length;

    assert.ok(
      pairedBothCountVi >= 8,
      `Expected >= 8 paired VI+EN slots, got ${pairedBothCountVi}`
    );
    assert.ok(
      pairedBothCountEn >= 8,
      `Expected >= 8 paired EN+VI slots, got ${pairedBothCountEn}`
    );
  } finally {
    restore();
  }
});

test('Graceful null fallback for Office of Readings, Night Prayer, and Advent seasonal propers while Vietnamese stays intact', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const ordinaryDay = resolveDay('2026-07-19', '08:00');
    assert.equal(await assembleEnglishLiturgicalHour(ordinaryDay, 'OFFICE_OF_READINGS'), null);
    assert.equal(await assembleEnglishLiturgicalHour(ordinaryDay, 'NIGHT_PRAYER'), null);

    // 2026-12-18 = Advent Weekday (outside Ordinary Time English scope -> null fallback)
    const adventDay = resolveDay('2026-12-18', '08:00');
    const seasonalOpt = adventDay.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY') ?? null;
    assert.equal(await assembleEnglishLiturgicalHour(adventDay, 'MORNING_PRAYER', seasonalOpt), null);

    // Informative English notices
    assert.match(getEnglishKpvUnavailableNotice('OFFICE_OF_READINGS', 'ORDINARY_2'), /Office of Readings/i);
    assert.match(getEnglishKpvUnavailableNotice('NIGHT_PRAYER', 'ORDINARY_2'), /Night Prayer/i);
    assert.match(getEnglishKpvUnavailableNotice('MORNING_PRAYER', 'ADVENT'), /Advent/i);

    // Vietnamese Advent resolution remains 100% untouched
    const viAdvent = await resolveVerbatimPdfHourSections({
      resolvedDay: adventDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: adventDay.primaryCelebration.slug,
      displayedTitle: adventDay.primaryCelebration.title,
      displayedRankCode: adventDay.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(viAdvent && viAdvent.sections.length >= 6);
  } finally {
    restore();
  }
});
