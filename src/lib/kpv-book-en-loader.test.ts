import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  getEnglishKpvUnavailableNotice,
  loadEnAdventChristmas,
  loadEnCommons,
  loadEnCompline,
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

test('Graceful null fallback for Office of Readings and Lent/Easter while Night Prayer, Advent, Christmas, and VI stay intact', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const ordinaryDay = resolveDay('2026-07-19', '08:00');
    const ordinaryOor = await assembleEnglishLiturgicalHour(ordinaryDay, 'OFFICE_OF_READINGS');
    assert.ok(ordinaryOor && ordinaryOor.sections.length >= 5);
    assert.match(flattenEnText(ordinaryOor.sections), /Lord, open my lips|Office of Readings/i);

    // Night Prayer now resolves cleanly in English!
    const compline = await assembleEnglishLiturgicalHour(ordinaryDay, 'NIGHT_PRAYER');
    assert.ok(compline && compline.sections.length >= 6);
    assert.match(flattenEnText(compline.sections), /Psalm 91|Nunc Dimittis|Canticle of Simeon/i);

    // 2026-03-04 = Lent weekday (now fully supported in English!)
    const lentDay = resolveDay('2026-03-04', '08:00');
    assert.equal(lentDay.season, 'LENT');
    const lentSeasonalOpt = lentDay.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY') ?? null;
    const lentMp = await assembleEnglishLiturgicalHour(lentDay, 'MORNING_PRAYER', lentSeasonalOpt);
    assert.ok(lentMp && lentMp.sections.length >= 6);
    assert.match(flattenEnText(lentMp.sections), /Lent|Concluding Prayer|Benedictus|Psalm/i);

    // Informative English notices (Lent/Easter & Office of Readings)
    assert.match(getEnglishKpvUnavailableNotice('OFFICE_OF_READINGS', 'ORDINARY_2'), /Office of Readings/i);
    assert.match(getEnglishKpvUnavailableNotice('MORNING_PRAYER', 'LENT'), /Lent/i);
    assert.match(getEnglishKpvUnavailableNotice('MORNING_PRAYER', 'EASTER'), /Easter/i);

    // ICEL copyright notice is present in index.json
    const index = await loadKpvEnIndex();
    assert.match(index.copyrightNotice ?? '', /ICEL/i);

    // Vietnamese Advent resolution remains 100% untouched
    const adventDay = resolveDay('2026-12-18', '08:00');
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

test('Expanded EN Compline + Bilingual VI/EN Night Prayer alignment works cleanly for Sunday 2026-12-20', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const complineData = await loadEnCompline();
    assert.ok(complineData.days['0']);
    assert.ok(complineData.days['6']);

    const day = resolveDay('2026-12-20', '21:00');
    const [viNight, enNight] = await Promise.all([
      resolveVerbatimPdfHourSections({
        resolvedDay: day,
        activeHour: 'NIGHT_PRAYER',
        displayedSlug: day.primaryCelebration.slug,
        displayedTitle: day.primaryCelebration.title,
        displayedRankCode: day.primaryCelebration.rankCode,
        isSeasonalOption: true,
      }),
      assembleEnglishLiturgicalHour(day, 'NIGHT_PRAYER'),
    ]);

    assert.ok(viNight && viNight.sections.length >= 5);
    assert.ok(enNight && enNight.sections.length >= 7);

    const enText = flattenEnText(enNight.sections);
    assert.match(enText, /Psalm 91/i);
    assert.match(enText, /Canticle of Simeon|Nunc Dimittis/i);
    assert.match(enText, /Marian Antiphon|Hail, holy Queen|Loving Mother/i);

    // Bilingual pairing aligns Gospel Canticle (Nunc Dimittis) and Dismissal / Marian Antiphon cleanly
    const viBefore = JSON.stringify(viNight.sections);
    const bilingual = mergeBilingualViAndEnHourSections(viNight.sections, enNight.sections, 'en');
    assert.equal(JSON.stringify(viNight.sections), viBefore);

    const simeonPaired = bilingual.find(
      (s) =>
        /Canticle of Simeon|Nunc Dimittis/i.test(s.titleByLang?.en ?? '') &&
        Boolean(s.blocksByLang?.vi?.length) &&
        Boolean(s.blocksByLang?.en?.length)
    );
    assert.ok(simeonPaired, 'Expected Canticle of Simeon (Nunc Dimittis) to pair with VI Compline canticle');

    const pairedCount = bilingual.filter(
      (s) => Boolean(s.blocksByLang?.vi?.length && s.blocksByLang?.en?.length)
    ).length;
    assert.ok(pairedCount >= 6, `Expected >= 6 paired VI+EN Compline slots, got ${pairedCount}`);
  } finally {
    restore();
  }
});

test('Expanded EN Advent IV Sunday (2026-12-20) injects Dec 20 Benedictus & O-Antiphon, keeps Dan 3, honors Sext Ps 23 & 76, and overrides Terce/None Psalter antiphons', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const seasonData = await loadEnAdventChristmas();
    assert.ok(seasonData.entriesById['advent-w4-d0']);
    assert.ok(seasonData.entriesById['advent-12-20']);

    const day = resolveDay('2026-12-20', '08:00');
    assert.equal(day.season, 'ADVENT');

    // Morning Prayer: Dec 20 Benedictus antiphon injected (placeholder rubric stripped) + Daniel 3:52-57 canticle
    const morning = await assembleEnglishLiturgicalHour(day, 'MORNING_PRAYER');
    assert.ok(morning && morning.sections.length >= 8);
    const morningText = flattenEnText(morning.sections);
    assert.match(morningText, /Daniel 3:52-57/i, 'Expected Daniel 3:52-57 canticle on Advent IV Morning Prayer');
    assert.match(
      morningText,
      /The angel Gabriel was sent to the Virgin Mary/i,
      'Expected Dec 20 Benedictus antiphon injected into Advent IV Morning Prayer'
    );
    assert.equal(
      /The Benedictus antiphon is taken from the office of the day/i.test(morningText),
      false,
      'Benedictus placeholder rubric must be stripped'
    );

    // Midday Terce: seasonal Psalmody Antiphon overrides Corpus Christi Ps 23 antiphons
    const terce = await assembleEnglishLiturgicalHour(day, 'MIDDAY_TERCE');
    assert.ok(terce && terce.sections.length >= 5);
    const terceText = flattenEnText(terce.sections);
    assert.match(terceText, /This is the good news the prophets foretold/i);
    assert.equal(/He who eats this bread will live forever/i.test(terceText), false, 'Corpus Christi antiphon must be overridden in Terce');
    assert.equal(/Psalmody Antiphon/i.test(terceText), false);

    // Midday Sext: honors embedded proper Psalms 23 & 76 directly
    const sext = await assembleEnglishLiturgicalHour(day, 'MIDDAY_SEXT');
    assert.ok(sext && sext.sections.length >= 5);
    const sextText = flattenEnText(sext.sections);
    assert.match(sextText, /Psalm 23/i, 'Expected embedded proper Psalm 23 in Advent IV Sext');
    assert.match(sextText, /Psalm 76/i, 'Expected embedded proper Psalm 76 in Advent IV Sext');
    assert.match(sextText, /The angel Gabriel said to Mary in greeting/i);
    assert.match(sextText, /Concluding Prayer/i, 'Expected Concluding Prayer in Advent IV Sext');
    assert.equal(/Psalmody Antiphon/i.test(sextText), false, 'Placeholder stub must be hydrated');
    assert.equal(/He who eats this bread will live forever/i.test(sextText), false);

    // Midday None: seasonal Psalmody Antiphon overrides Corpus Christi Ps 23 antiphons
    const none = await assembleEnglishLiturgicalHour(day, 'MIDDAY_NONE');
    assert.ok(none && none.sections.length >= 5);
    const noneText = flattenEnText(none.sections);
    assert.match(noneText, /Mary said: My soul is deeply troubled/i);
    assert.equal(/He who eats this bread will live forever/i.test(noneText), false, 'Corpus Christi antiphon must be overridden in None');
    assert.equal(/Pay your vows and bring offerings/i.test(noneText), false, 'Psalter Week IV Sunday antiphon must be overridden in None');

    // Evening Prayer II: Dec 20 O-Antiphon (O Key of David) injected and placeholder rubric stripped
    const evening2 = await assembleEnglishLiturgicalHour(day, 'EVENING_PRAYER_2');
    assert.ok(evening2 && evening2.sections.length >= 8);
    const ev2Text = flattenEnText(evening2.sections);
    assert.match(ev2Text, /O Key of David/i, 'Expected Dec 20 O-Antiphon (O Key of David) in Advent IV Evening Prayer II');
    assert.equal(
      /December 17:|Magnificat O-Antiphon is taken from the day/i.test(ev2Text),
      false,
      'O-Antiphon placeholder rubric must be stripped and replaced by exact date O-Antiphon'
    );
    assert.equal(
      /\(Canticle of Mary\)\s*Antiphon:/i.test(ev2Text),
      false,
      'Raw (Canticle of Mary) Antiphon: stub must be cleaned'
    );

    // Vietnamese Advent IV Morning Prayer remains completely untouched
    const viMorning = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: day.primaryCelebration.slug,
      displayedTitle: day.primaryCelebration.title,
      displayedRankCode: day.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(viMorning && viMorning.sections.length >= 6);
  } finally {
    restore();
  }
});

test('Expanded EN Late Advent weekday (2026-12-18) merges Psalter psalms + post-Dec-17 Advent hymn + Dec 18 O-Antiphon and overrides Ps 22 Passiontide antiphons in None', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const day = resolveDay('2026-12-18', '08:00');
    const seasonalOpt = day.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY') ?? null;

    const morning = await assembleEnglishLiturgicalHour(day, 'MORNING_PRAYER', seasonalOpt);
    assert.ok(morning && morning.sections.length >= 8);
    const morningText = flattenEnText(morning.sections);
    assert.match(morningText, /Psalm\s+\d+/i);
    assert.match(morningText, /Canticle of Zechariah/i);

    const evening = await assembleEnglishLiturgicalHour(day, 'EVENING_PRAYER_2', seasonalOpt);
    assert.ok(evening && evening.sections.length >= 8);
    const eveningText = flattenEnText(evening.sections);
    assert.match(eveningText, /Psalm\s+\d+/i);
    assert.match(eveningText, /O sacred Lord|house of Israel/i, 'Expected Dec 18 O-Antiphon (O Adonai)');
    assert.match(eveningText, /My soul proclaims the greatness of the Lord/i);

    const sext = await assembleEnglishLiturgicalHour(day, 'MIDDAY_SEXT', seasonalOpt);
    assert.ok(sext && sext.sections.length >= 5);
    assert.match(flattenEnText(sext.sections), /Psalm\s+\d+/i);

    // Midday None: seasonal antiphon MUST override Passiontide Ps 22 antiphons
    const none = await assembleEnglishLiturgicalHour(day, 'MIDDAY_NONE', seasonalOpt);
    assert.ok(none && none.sections.length >= 5);
    const noneText = flattenEnText(none.sections);
    assert.match(noneText, /Psalm 22/i);
    assert.match(noneText, /Mary said: My soul is deeply troubled/i);
    assert.equal(
      /We saw him despised and rejected|garments of Jesus they divided/i.test(noneText),
      false,
      'Passiontide antiphons from Ps 22 must be completely overridden by the Advent Dec 18 seasonal antiphon'
    );
  } finally {
    restore();
  }
});

test('Expanded EN Christmas (2026-12-25), Mary Mother of God (2027-01-01), and Epiphany (2027-01-03) honor embedded proper Daytime Psalms & full hours', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    // 2026-12-25 Christmas Day: Sext embedded proper Ps 19B, 47, 48 & EP2 Short Reading (1 John 1:1-3)
    const christmasDay = resolveDay('2026-12-25', '08:00');
    const christmasSext = await assembleEnglishLiturgicalHour(christmasDay, 'MIDDAY_SEXT');
    assert.ok(christmasSext && christmasSext.sections.length >= 6);
    const christmasSextText = flattenEnText(christmasSext.sections);
    assert.match(christmasSextText, /Psalm 19B/i);
    assert.match(christmasSextText, /Psalm 47/i);
    assert.match(christmasSextText, /Psalm 48/i);
    assert.match(christmasSextText, /Mary treasured all these words/i);

    const christmasEp2 = await assembleEnglishLiturgicalHour(christmasDay, 'EVENING_PRAYER_2');
    assert.ok(christmasEp2 && christmasEp2.sections.length >= 10);
    assert.match(flattenEnText(christmasEp2.sections), /1 John 1:1-3/i);

    // 2027-01-01 Mary, Mother of God: embedded proper Terce (120/121/129), Sext (123/124/125), None (126/131/128)
    const jan1Day = resolveDay('2027-01-01', '08:00');
    const jan1Terce = await assembleEnglishLiturgicalHour(jan1Day, 'MIDDAY_TERCE');
    const jan1Sext = await assembleEnglishLiturgicalHour(jan1Day, 'MIDDAY_SEXT');
    const jan1None = await assembleEnglishLiturgicalHour(jan1Day, 'MIDDAY_NONE');
    assert.ok(jan1Terce && jan1Sext && jan1None);
    assert.match(flattenEnText(jan1Terce.sections), /Psalm 120[\s\S]*Psalm 121[\s\S]*Psalm 129/i);
    assert.match(flattenEnText(jan1Sext.sections), /Psalm 123[\s\S]*Psalm 124[\s\S]*Psalm 125/i);
    assert.match(flattenEnText(jan1None.sections), /Psalm 126[\s\S]*Psalm 131[\s\S]*Psalm 128/i);
    // Rubric-formatted leading antiphons on Jan 1 Sext/None are promoted to real antiphon blocks
    const ps123Sec = jan1Sext.sections.find((s) => /Psalm 123/i.test(s.titleByLang?.en ?? ''));
    assert.ok(ps123Sec?.blocksByLang?.en?.some((b) => b.type === 'antiphon' && /Mary treasured/i.test(b.text ?? '')));
    const ps126Sec = jan1None.sections.find((s) => /Psalm 126/i.test(s.titleByLang?.en ?? ''));
    assert.ok(ps126Sec?.blocksByLang?.en?.some((b) => b.type === 'antiphon' && /My own eyes have seen/i.test(b.text ?? '')));

    // 2027-01-03 Epiphany: embedded proper Sext Ps 47, 86:1-10, 98 + complete MP & EP2
    const epiphanyDay = resolveDay('2027-01-03', '08:00');
    const epiphanySext = await assembleEnglishLiturgicalHour(epiphanyDay, 'MIDDAY_SEXT');
    assert.ok(epiphanySext && epiphanySext.sections.length >= 6);
    const epiphanySextText = flattenEnText(epiphanySext.sections);
    assert.match(epiphanySextText, /Psalm 47/i);
    assert.match(epiphanySextText, /Psalm 86:1-10/i);
    assert.match(epiphanySextText, /Psalm 98/i);
    const epiphanyMp = await assembleEnglishLiturgicalHour(epiphanyDay, 'MORNING_PRAYER');
    const epiphanyEp2 = await assembleEnglishLiturgicalHour(epiphanyDay, 'EVENING_PRAYER_2');
    assert.ok(epiphanyMp && epiphanyMp.sections.length >= 10);
    assert.ok(epiphanyEp2 && epiphanyEp2.sections.length >= 10);
    assert.match(flattenEnText(epiphanyMp.sections), /Today the Bridegroom claims his bride/i);
    assert.match(flattenEnText(epiphanyEp2.sections), /Three mysteries mark this holy day/i);

    for (const dateISO of ['2026-12-25', '2027-01-01', '2027-01-03'] as const) {
      const day = resolveDay(dateISO, '08:00');
      for (const hour of ['MORNING_PRAYER', 'MIDDAY_SEXT', 'MIDDAY_NONE', 'EVENING_PRAYER_2'] as const) {
        const res = await assembleEnglishLiturgicalHour(day, hour);
        assert.ok(res && res.sections.length >= 5, `Expected full EN ${hour} on ${dateISO}`);
        const text = flattenEnText(res.sections);
        assert.match(text, /Psalm\s+\d+/i, `Expected real psalms in EN ${hour} on ${dateISO}`);
        assert.equal(
          /At one of the hours/i.test(text),
          false,
          `Raw psalm spillover must be stripped from Concluding Prayer in EN ${hour} on ${dateISO}`
        );
      }
    }

    // Verify Vietnamese Christmas Day remains 100% untouched
    const viChristmasDay = resolveDay('2026-12-25', '08:00');
    const viChristmasMorning = await resolveVerbatimPdfHourSections({
      resolvedDay: viChristmasDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: viChristmasDay.primaryCelebration.slug,
      displayedTitle: viChristmasDay.primaryCelebration.title,
      displayedRankCode: viChristmasDay.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(viChristmasMorning && viChristmasMorning.sections.length >= 6);
  } finally {
    restore();
  }
});

test('EN Memorial overlay on Christmas Weekday (2027-01-02 Sts. Basil & Gregory) replaces MP Short Reading, Responsory, Benedictus, Intercessions & Collect while preserving weekday Psalms (Ps 119, Ex 15, Ps 117)', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    const day = resolveDay('2027-01-02', '08:00');
    const morning = await assembleEnglishLiturgicalHour(day, 'MORNING_PRAYER');
    assert.ok(morning && morning.sections.length >= 11, `Expected complete merged MP on 2027-01-02, got ${morning?.sections.length}`);

    const titles = morning.sections.map((s) => s.titleByLang?.en ?? '');
    const fullText = flattenEnText(morning.sections);

    // Weekday Christmas Saturday psalms & structure MUST be preserved
    assert.ok(titles.some((t) => /^Introduction/i.test(t)), 'Expected weekday Introduction');
    assert.ok(titles.some((t) => /^Invitatory/i.test(t)), 'Expected weekday Invitatory');
    assert.ok(titles.some((t) => /Psalm 119/i.test(t)), 'Expected weekday Psalm 119');
    assert.ok(titles.some((t) => /Exodus 15/i.test(t)), 'Expected weekday Canticle Exodus 15');
    assert.ok(titles.some((t) => /Psalm 117/i.test(t)), 'Expected weekday Psalm 117');
    assert.ok(titles.some((t) => /Lord['’]s Prayer/i.test(t)), 'Expected The Lord\'s Prayer');
    assert.ok(titles.some((t) => /^Dismissal/i.test(t)), 'Expected Dismissal');

    // Memorial sections from sanc-en-01-02-1 MUST replace the weekday's corresponding sections
    assert.ok(titles.some((t) => /Short Reading \(Wisdom 7:13-14\)/i.test(t)), 'Expected Memorial Short Reading (Wisdom 7:13-14)');
    assert.match(fullText, /Those who are learned will be as radiant as the sky/i, 'Expected Memorial Benedictus antiphon');
    assert.match(fullText, /Basil and Gregory/i, 'Expected Memorial Concluding Prayer for Sts. Basil & Gregory');
    assert.equal(
      titles.filter((t) => /^Short Reading/i.test(t)).length,
      1,
      'Short Reading must be cleanly replaced (no duplicate)'
    );
    assert.equal(
      titles.filter((t) => /^Responsory/i.test(t)).length,
      1,
      'Responsory must be cleanly replaced (no duplicate)'
    );
    assert.equal(
      titles.filter((t) => /^Intercessions/i.test(t)).length,
      1,
      'Intercessions must be cleanly replaced (no duplicate)'
    );
    assert.equal(
      titles.filter((t) => /^Concluding Prayer/i.test(t)).length,
      1,
      'Concluding Prayer must be cleanly replaced (no duplicate)'
    );

    // Vietnamese 2027-01-02 Morning Prayer remains intact
    const viMorning = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: day.primaryCelebration.slug,
      displayedTitle: day.primaryCelebration.title,
      displayedRankCode: day.primaryCelebration.rankCode,
      isSeasonalOption: false,
      sourceMonth: 1,
      sourceDay: 2,
    });
    assert.ok(viMorning && viMorning.sections.length >= 6);
  } finally {
    restore();
  }
});

test('Expanded EN Sanctorale (01-04 Seton & 07-09 Martyrs of China) works in DIOCESAN while CM/DC Vincentian Propers stay 100% intact', async () => {
  const { restore } = installFsFetchForKpvViAndEn();
  try {
    // 1. 07-09 St. Augustine Zhao Rong & Companions in DIOCESAN (empty properSections -> hydrated from Common of Martyrs)
    const chinaDayDiocesan = resolveDay('2026-07-09', '08:00', 'DIOCESAN');
    const chinaDiocesan = await resolveEnglishKpvHourSections({
      resolvedDay: chinaDayDiocesan,
      activeHour: 'MORNING_PRAYER',
      branchCode: 'DIOCESAN',
      displayedSlug: 'st-augustine-zhao-rong',
      displayedTitle: 'Saint Augustine Zhao Rong, Priest, and Companions, Martyrs',
      displayedRankCode: 'MEMORIAL_OPTIONAL',
      isSeasonalOption: false,
      sourceMonth: 7,
      sourceDay: 9,
    });
    assert.ok(chinaDiocesan && chinaDiocesan.sections.length >= 8);
    assert.match(flattenEnText(chinaDiocesan.sections), /Concluding Prayer/i);

    // 2. 01-04 St. Elizabeth Ann Seton in DIOCESAN (Sanctorale during Christmas season before Epiphany)
    const setonDayDiocesan = resolveDay('2027-01-04', '08:00', 'DIOCESAN');
    const setonDiocesan = await resolveEnglishKpvHourSections({
      resolvedDay: setonDayDiocesan,
      activeHour: 'MORNING_PRAYER',
      branchCode: 'DIOCESAN',
      displayedSlug: 'st-elizabeth-ann-seton',
      displayedTitle: 'Saint Elizabeth Ann Seton, Religious',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
      sourceMonth: 1,
      sourceDay: 4,
    });
    assert.ok(setonDiocesan && setonDiocesan.sections.length >= 8);
    assert.match(flattenEnText(setonDiocesan.sections), /Elizabeth Ann Seton/i);

    // 3. 01-04 St. Elizabeth Ann Seton in CM keeps Propers_Final.pdf Benedictus antiphon & proper prayer
    const setonDayCm = resolveDay('2027-01-04', '08:00', 'CM');
    const setonCm = await resolveEnglishKpvHourSections({
      resolvedDay: setonDayCm,
      activeHour: 'MORNING_PRAYER',
      branchCode: 'CM',
      displayedSlug: 'st-elizabeth-ann-seton',
      displayedTitle: 'Saint Elizabeth Ann Bayley Seton, Religious',
      displayedRankCode: 'MEMORIAL_PROPER',
      isSeasonalOption: false,
      sourceMonth: 1,
      sourceDay: 4,
    });
    assert.ok(setonCm && setonCm.sections.length >= 8);
    assert.match(flattenEnText(setonCm.sections), /What joy to be near to my God/i);
    assert.match(setonCm.sourceLabel, /CM & DC Proper|Vincentian Proper/i);

    // 4. 05-09 St. Louise de Marillac, 09-27 St. Vincent de Paul, 11-27 Miraculous Medal in CM/DC stay 100% intact
    const louiseDay = resolveDay('2026-05-09', '08:00', 'DC');
    const louiseRes = await resolveEnglishKpvHourSections({
      resolvedDay: louiseDay,
      activeHour: 'MORNING_PRAYER',
      branchCode: 'DC',
      displayedSlug: 'st-louise-de-marillac',
      displayedTitle: 'Saint Louise de Marillac, Religious',
      displayedRankCode: 'SOLEMNITY_PROPER',
      isSeasonalOption: false,
      sourceMonth: 5,
      sourceDay: 9,
    });
    assert.ok(louiseRes && louiseRes.sections.length >= 8);
    assert.match(louiseRes.sourceLabel, /CM & DC Proper|Vincentian Proper/i);

    const vincentDay = resolveDay('2027-09-27', '08:00', 'CM');
    const vincentRes = await resolveEnglishKpvHourSections({
      resolvedDay: vincentDay,
      activeHour: 'MORNING_PRAYER',
      branchCode: 'CM',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: 'Saint Vincent de Paul, Priest',
      displayedRankCode: 'SOLEMNITY_PROPER',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 27,
    });
    assert.ok(vincentRes && vincentRes.sections.length >= 8);
    assert.match(vincentRes.sourceLabel, /CM & DC Proper|Vincentian Proper/i);

    const medalDay = resolveDay('2026-11-27', '08:00', 'DC');
    const medalRes = await resolveEnglishKpvHourSections({
      resolvedDay: medalDay,
      activeHour: 'MORNING_PRAYER',
      branchCode: 'DC',
      displayedSlug: 'our-lady-miraculous-medal',
      displayedTitle: 'The Blessed Virgin Mary of the Miraculous Medal',
      displayedRankCode: 'FEAST_PROPER',
      isSeasonalOption: false,
      sourceMonth: 11,
      sourceDay: 27,
    });
    assert.ok(medalRes && medalRes.sections.length >= 8);
    assert.match(medalRes.sourceLabel, /CM & DC Proper|Vincentian Proper/i);
  } finally {
    restore();
  }
});
