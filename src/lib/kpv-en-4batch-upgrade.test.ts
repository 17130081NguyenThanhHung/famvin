import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import type { HourSectionItem, LiturgicalHourType } from '../types/liturgy';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  getEnglishKpvUnavailableNotice,
  loadEnAdventChristmas,
  loadEnCommons,
  loadEnCompline,
  loadEnEaster,
  loadEnLent,
  loadEnOrdinarySundays,
  loadEnPsalterWeek,
  loadEnSolemnities,
  loadKpvEnIndex,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';

type BlockItem = NonNullable<NonNullable<HourSectionItem['blocksByLang']>['en']>[number];

interface RawSection {
  id: string;
  title: string;
  blocks: BlockItem[];
}

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');
const VIETNAMESE_DIACRITIC_RE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

function installFsFetch(): () => void {
  const originalFetch = globalThis.fetch;
  clearKpvBookMemoryCache();
  clearKpvBookEnMemoryCache();
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const cleanPath = urlStr.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
    if (cleanPath.startsWith('/data/')) {
      const fullPath = path.join(PUBLIC_ROOT, cleanPath.slice(1));
      if (fs.existsSync(fullPath)) {
        return new Response(fs.readFileSync(fullPath, 'utf8'), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not found', { status: 404 });
    }
    return originalFetch(input);
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
    clearKpvBookMemoryCache();
    clearKpvBookEnMemoryCache();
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

function flattenBlocks(blocks: BlockItem[] | undefined): string {
  return (blocks ?? [])
    .map((b) => [b.label, b.leader, b.people, b.text, ...(b.lines ?? [])].filter(Boolean).join(' '))
    .join(' ');
}

function flattenRawSections(sections: RawSection[]): string {
  return sections
    .map((sec) => `${sec.title}\n${flattenBlocks(sec.blocks)}`)
    .join('\n');
}

function flattenEnHourItems(sections: HourSectionItem[]): string {
  return sections
    .map((sec) => `${sec.titleByLang?.en ?? ''}\n${flattenBlocks(sec.blocksByLang?.en)}`)
    .join('\n');
}

function assertCleanEnglishHour(sections: HourSectionItem[], label: string) {
  assert.ok(sections.length >= 5, `${label}: expected >= 5 sections, got ${sections.length}`);
  const txt = flattenEnHourItems(sections);
  assert.equal(
    VIETNAMESE_DIACRITIC_RE.test(txt),
    false,
    `${label}: unexpected Vietnamese diacritics leaked into English output`
  );
  assert.equal(
    /Full text of the Canticle/i.test(txt),
    false,
    `${label}: unhydrated Canticle stub rubric remained`
  );
}

test('Batch 2 — index.json, loadEnLent() (46 days), loadEnEaster() (53 days), and full Lent/Triduum/Easter resolution', async () => {
  const restore = installFsFetch();
  try {
    const index = await loadKpvEnIndex();
    assert.equal(index.seasons?.LENT, 'season-lent.json');
    assert.equal(index.seasons?.TRIDUUM, 'season-lent.json');
    assert.equal(index.seasons?.EASTER, 'season-easter.json');

    const lentData = await loadEnLent();
    const easterData = await loadEnEaster();
    assert.equal(Object.keys(lentData.entriesById).length, 46);
    assert.equal(Object.keys(easterData.entriesById).length, 53);

    // 1. Ash Wednesday (2026-02-18) + Thu & Sat after Ash Wed
    for (const dateISO of ['2026-02-18', '2026-02-19', '2026-02-21']) {
      const day = resolveDay(dateISO, '08:00');
      assert.equal(day.season, 'LENT');
      const seasonal = day.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY');
      const mp = await resolveEnglishKpvHourSections({
        resolvedDay: day,
        activeHour: 'MORNING_PRAYER',
        displayedSlug: seasonal?.celebrationSlug ?? day.primaryCelebration.slug,
        displayedTitle: seasonal?.title ?? day.primaryCelebration.title,
        displayedRankCode: seasonal?.rankCode ?? day.primaryCelebration.rankCode,
        isSeasonalOption: true,
      });
      assert.ok(mp, `${dateISO} MP must resolve`);
      assertCleanEnglishHour(mp.sections, `${dateISO} MP`);
      const txt = flattenEnHourItems(mp.sections);
      assert.match(txt, /Come, let us sing to the Lord/i, `${dateISO}: Invitatory Psalm 95 must be hydrated`);
      assert.match(txt, /Blessed be the Lord, the God of Israel/i, `${dateISO}: Benedictus must be hydrated`);
    }

    // 2. Saturday of Lent Week 1 EP1 (2026-02-28) -> Sunday of Lent Week 2 (lent-w2-d0)
    const lentW1Sat = resolveDay('2026-02-28', '18:00');
    const lentW2Ep1 = await resolveEnglishKpvHourSections({
      resolvedDay: lentW1Sat,
      activeHour: 'EVENING_PRAYER_1',
      displayedSlug: lentW1Sat.primaryCelebration.slug,
      displayedTitle: lentW1Sat.primaryCelebration.title,
      displayedRankCode: lentW1Sat.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(lentW2Ep1);
    assertCleanEnglishHour(lentW2Ep1.sections, 'Lent W1 Sat EP1 -> Lent W2 Sun');
    assert.match(flattenEnHourItems(lentW2Ep1.sections), /Second Sunday of Lent|transfigured|My soul proclaims/i);

    // 3. Lent Sunday EP2 uses 1 Peter 2:21b-24 canticle instead of Revelation 19:1-7 (no Alleluia in Lent)
    const lentSun2 = resolveDay('2026-03-01', '18:00');
    const lentSun2Ep2 = await resolveEnglishKpvHourSections({
      resolvedDay: lentSun2,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: lentSun2.primaryCelebration.slug,
      displayedTitle: lentSun2.primaryCelebration.title,
      displayedRankCode: lentSun2.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(lentSun2Ep2);
    assertCleanEnglishHour(lentSun2Ep2.sections, 'Lent W2 Sun EP2');
    assert.match(flattenEnHourItems(lentSun2Ep2.sections), /1 Peter 2:21b-24|Christ suffered for you/i);
    assert.equal(/Revelation 19:1-7/i.test(flattenEnHourItems(lentSun2Ep2.sections)), false);

    // 4. Saturday of Lent Week 5 EP1 (2026-03-28) -> Palm Sunday (lent-palm-sun)
    const lentW5Sat = resolveDay('2026-03-28', '18:00');
    const palmEp1 = await resolveEnglishKpvHourSections({
      resolvedDay: lentW5Sat,
      activeHour: 'EVENING_PRAYER_1',
      displayedSlug: lentW5Sat.primaryCelebration.slug,
      displayedTitle: lentW5Sat.primaryCelebration.title,
      displayedRankCode: lentW5Sat.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(palmEp1);
    assertCleanEnglishHour(palmEp1.sections, 'Lent W5 Sat EP1 -> Palm Sunday');
    assert.match(flattenEnHourItems(palmEp1.sections), /Palm|Passion|My soul proclaims/i);

    // 5. Holy Week (Mon 2026-03-30) & Triduum (Thu 2026-04-02, Fri 2026-04-03, Sat 2026-04-04)
    for (const dateISO of ['2026-03-30', '2026-04-02', '2026-04-03', '2026-04-04']) {
      const day = resolveDay(dateISO, '08:00');
      const mp = await resolveEnglishKpvHourSections({
        resolvedDay: day,
        activeHour: 'MORNING_PRAYER',
        displayedSlug: day.primaryCelebration.slug,
        displayedTitle: day.primaryCelebration.title,
        displayedRankCode: day.primaryCelebration.rankCode,
        isSeasonalOption: true,
      });
      assert.ok(mp, `${dateISO} MP must resolve`);
      assertCleanEnglishHour(mp.sections, `${dateISO} MP`);
    }

    // 6. Easter Sunday (2026-04-05), Easter Octave (2026-04-06, Sat 2026-04-11 EP1 -> W2), Ascension (2026-05-14/17), Pentecost (2026-05-24)
    for (const { dateISO, hour } of [
      { dateISO: '2026-04-05', hour: 'MORNING_PRAYER' as LiturgicalHourType },
      { dateISO: '2026-04-06', hour: 'MIDDAY_SEXT' as LiturgicalHourType },
      { dateISO: '2026-04-11', hour: 'EVENING_PRAYER_1' as LiturgicalHourType },
      { dateISO: '2026-05-14', hour: 'MORNING_PRAYER' as LiturgicalHourType },
      { dateISO: '2026-05-17', hour: 'EVENING_PRAYER_2' as LiturgicalHourType },
      { dateISO: '2026-05-24', hour: 'MORNING_PRAYER' as LiturgicalHourType },
    ]) {
      const day = resolveDay(dateISO, hour.startsWith('EVENING') ? '18:00' : '08:00');
      assert.equal(day.season, 'EASTER');
      const res = await resolveEnglishKpvHourSections({
        resolvedDay: day,
        activeHour: hour,
        displayedSlug: day.primaryCelebration.slug,
        displayedTitle: day.primaryCelebration.title,
        displayedRankCode: day.primaryCelebration.rankCode,
        isSeasonalOption: true,
      });
      assert.ok(res, `${dateISO} ${hour} must resolve`);
      assertCleanEnglishHour(res.sections, `${dateISO} ${hour}`);
    }

    // 7. Memorial during Easter (2026-04-29 St. Catherine of Siena) & English OOR in Lent/Triduum/Easter
    const catherineDay = resolveDay('2026-04-29', '08:00');
    const catherineMp = await resolveEnglishKpvHourSections({
      resolvedDay: catherineDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: catherineDay.primaryCelebration.slug,
      displayedTitle: catherineDay.primaryCelebration.title,
      displayedRankCode: catherineDay.primaryCelebration.rankCode,
      isSeasonalOption: false,
      sourceMonth: 4,
      sourceDay: 29,
    });
    assert.ok(catherineMp);
    assertCleanEnglishHour(catherineMp.sections, '2026-04-29 St. Catherine of Siena MP');
    assert.match(flattenEnHourItems(catherineMp.sections), /Catherine/i);

    for (const dateISO of ['2026-03-04', '2026-04-03', '2026-04-15']) {
      const day = resolveDay(dateISO, '07:00');
      const oor = await resolveEnglishKpvHourSections({
        resolvedDay: day,
        activeHour: 'OFFICE_OF_READINGS',
        displayedSlug: day.primaryCelebration.slug,
        displayedTitle: day.primaryCelebration.title,
        displayedRankCode: day.primaryCelebration.rankCode,
        isSeasonalOption: true,
      });
      assert.ok(oor, `${dateISO} English OOR must resolve`);
      assertCleanEnglishHour(oor.sections, `${dateISO} English OOR`);
      assert.match(flattenEnHourItems(oor.sections), /Office of Readings|Psalm/i);
    }

    // 8. Notice reflects full Lent/Triduum/Easter English support
    assert.match(getEnglishKpvUnavailableNotice('MORNING_PRAYER', 'LENT'), /includes full seasonal propers.*Lent.*Triduum.*Easter/i);
    assert.match(getEnglishKpvUnavailableNotice('MORNING_PRAYER', 'TRIDUUM'), /includes full seasonal propers.*Lent.*Triduum.*Easter/i);
    assert.match(getEnglishKpvUnavailableNotice('MORNING_PRAYER', 'EASTER'), /includes full seasonal propers.*Lent.*Triduum.*Easter/i);
  } finally {
    restore();
  }
});

test('Batch 2 — Commons & Solemnities gaps are fixed cleanly', async () => {
  const restore = installFsFetch();
  try {
    const commons = await loadEnCommons();
    const ducMariaText = flattenRawSections(commons.items.DUC_MARIA.properSections ?? []);
    assert.match(ducMariaText, /Lord God, give to your people the joy of continual health in mind and body/i);
    assert.equal(/^Ordinary Time:\s*$/i.test(ducMariaText.trim()), false);

    const martyrMpText = flattenRawSections(commons.items.THANH_TU_DAO.hours.MORNING_PRAYER ?? []);
    assert.match(martyrMpText, /Our Savior's faithfulness is mirrored/i);
    assert.match(martyrMpText, /You redeemed us by your blood/i);

    for (const hc of ['EVENING_PRAYER_1', 'EVENING_PRAYER_2'] as const) {
      const txt = flattenRawSections(commons.items.THANH_TIEN_SI.hours[hc] ?? []);
      assert.match(txt, /Bring salvation to your people, Lord/i);
    }
    assert.match(
      flattenRawSections(commons.items.THANH_TIEN_SI.hours.MORNING_PRAYER ?? []),
      /Nourish your people, Lord/i
    );

    assert.match(
      flattenRawSections(commons.items.THANH_TRINH_NU.hours.EVENING_PRAYER_2 ?? []),
      /When the Bridegroom came, he found the wise virgin ready/i
    );

    const solemnities = await loadEnSolemnities();
    assert.match(
      flattenRawSections(solemnities.items.MINH_MAU_THANH.hours.EVENING_PRAYER_1 ?? []),
      /Christ, the bread of heaven, grant us everlasting life/i
    );

    const ihm = solemnities.items.TRAI_TIM_ME;
    assert.ok(ihm.hours.EVENING_PRAYER_1 && ihm.hours.EVENING_PRAYER_1.length >= 6);
    assert.match(flattenRawSections(ihm.hours.MIDDAY_TERCE ?? []), /Zephaniah 3:14,\s*15b/i);
    assert.match(flattenRawSections(ihm.hours.MIDDAY_SEXT ?? []), /Zechariah 9:9a/i);
    assert.match(flattenRawSections(ihm.hours.MIDDAY_NONE ?? []), /Judith 13:31/i);
    for (const hc of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
      const secs = ihm.hours[hc] ?? [];
      assert.ok(secs.some((s) => /^Responsory/i.test(s.title)), `TRAI_TIM_ME.${hc} needs separate Responsory`);
      assert.match(flattenRawSections(secs), /Through Christ our Lord\./i);
    }
  } finally {
    restore();
  }
});

test('Batch 1 — Advent, Christmas & Compline fixes verified', async () => {
  const restore = installFsFetch();
  try {
    const season = await loadEnAdventChristmas();

    for (const id of ['advent-w1-d5', 'advent-w2-d5', 'advent-w3-d5']) {
      const mp = season.entriesById[id]?.hours.MORNING_PRAYER;
      assert.ok(mp && mp.length >= 8, `${id} must have MORNING_PRAYER`);
      const txt = flattenRawSections(mp);
      assert.match(txt, /Jeremiah 30:21,\s*22/i);
      assert.match(txt, /Your light will come/i);
      assert.match(txt, /Come, let us worship the Lord, the King who is to come/i);
    }

    for (let d = 17; d <= 24; d++) {
      const id = `advent-12-${d}`;
      assert.equal(
        season.entriesById[id]?.invitatoryAntiphon,
        'The Lord, the ruler of all, is coming; come, let us adore him.',
        `${id} must declare late Advent invitatoryAntiphon`
      );
    }

    // Verify 2026-12-18 MP actually displays the late Advent invitatory antiphon
    const dec18 = resolveDay('2026-12-18', '08:00');
    const dec18Mp = await resolveEnglishKpvHourSections({
      resolvedDay: dec18,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: dec18.primaryCelebration.slug,
      displayedTitle: dec18.primaryCelebration.title,
      displayedRankCode: dec18.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(dec18Mp);
    assert.match(
      flattenEnHourItems(dec18Mp.sections),
      /The Lord, the ruler of all, is coming; come, let us adore him\./i
    );

    const dec27Text = flattenRawSections(season.entriesById['christmas-12-27']?.hours.MORNING_PRAYER ?? []);
    assert.match(dec27Text, /O God, the eagle rises toward the Sun/i);
    assert.equal(/Let heav'n with acclamations ring/i.test(dec27Text), false);

    const sun2Ep2 = season.entriesById['christmas-2nd-sunday']?.hours.EVENING_PRAYER_2 ?? [];
    const sun2Collect = sun2Ep2.find((s) => /^Concluding Prayer/i.test(s.title));
    assert.ok(sun2Collect);
    assert.match(flattenRawSections([sun2Collect]), /God of power and life, glory of all who believe in you/i);
    assert.equal(/\bAmen\.?\s*$/i.test(flattenRawSections([sun2Collect]).trim()), false);

    const w2d2Collects = Object.values(season.entriesById['advent-w2-d2']?.hours ?? {})
      .flat()
      .filter((s) => /^Concluding Prayer/i.test(s.title));
    for (const c of w2d2Collects) {
      assert.equal(/\bAmen\.?\s*$/i.test(flattenRawSections([c]).trim()), false);
    }

    // Compline has Salve Regina on all 7 days
    const compline = await loadEnCompline();
    for (let d = 0; d <= 6; d++) {
      const txt = flattenRawSections(compline.days[String(d)].sections);
      assert.match(txt, /Salve,?\s+Regina|Hail,?\s+holy\s+Queen/i, `compline day ${d} must include Salve Regina`);
    }
  } finally {
    restore();
  }
});

test('Batch 3 — 4-Week Psalter & Ordinary Time Sundays cleaned', async () => {
  const restore = installFsFetch();
  try {
    for (const w of [1, 2, 3, 4] as const) {
      const pw = await loadEnPsalterWeek(w);
      for (let d = 0; d <= 6; d++) {
        const day = pw.days[String(d)];
        for (const [hc, secs] of Object.entries(day.hours)) {
          for (const sec of secs) {
            const txt = flattenRawSections([sec]);
            if (/Invitatory|Psalm|Canticle/i.test(sec.title)) {
              const glories = txt.match(/Glory (?:be )?to the Father/gi) ?? [];
              assert.ok(glories.length <= 1, `psalter-w${w}-d${d}.${hc} [${sec.title}] dup Glory`);
              if (/Daniel\s+3:57/i.test(sec.title)) {
                assert.equal(glories.length, 0, `psalter-w${w}-d${d}.${hc} Daniel 3 must have no Glory Be`);
              }
            }
            if (/^Concluding Prayer/i.test(sec.title)) {
              assert.equal(/\bAmen\.?\s*$/i.test(txt.trim()), false, `psalter-w${w}-d${d}.${hc} trailing Amen`);
            }
          }
          if (hc.startsWith('MIDDAY_')) {
            const sr = secs.find((s) => /^Short Reading/i.test(s.title));
            const resp = secs.find((s) => /^Responsory/i.test(s.title));
            assert.ok(sr, `psalter-w${w}-d${d}.${hc} missing Short Reading`);
            assert.ok(resp, `psalter-w${w}-d${d}.${hc} missing Responsory`);
            assert.equal(
              (sr.blocks ?? []).some((b) => b.type === 'response'),
              false,
              `psalter-w${w}-d${d}.${hc} fused Daytime Responsory`
            );
            if (d === 0) {
              const collect = secs.find((s) => /^Concluding Prayer/i.test(s.title));
              assert.ok(collect);
              assert.equal(
                /who lives and reigns with you/i.test(flattenRawSections([collect])),
                false,
                `psalter-w${w}-d0.${hc} must use GILH §54 short conclusion`
              );
            }
          }
        }
      }
    }

    const sundays = await loadEnOrdinarySundays();
    const serialized = JSON.stringify(sundays.weeks);
    assert.equal(
      /My yolk|nor man|an bought it|Where you treasure is|whoever believe\b|Son of the loving God/i.test(serialized),
      false
    );
    assert.match(JSON.stringify(sundays.weeks['34']), /Almighty and merciful God|King of kings/i);
    assert.equal(/See As In Christ The King/i.test(JSON.stringify(sundays.weeks['34'])), false);
  } finally {
    restore();
  }
});

test('Batch 4 & Guardrails — Sanctorale completeness, Vincentian CM/DC preservation, Vietnamese untouched, schema bumped', async () => {
  const restore = installFsFetch();
  try {
    let emptyCount = 0;
    let dupGloryCount = 0;
    let fusedDaytimeCount = 0;
    let longDaytimeCollectCount = 0;

    for (let m = 1; m <= 12; m++) {
      const mm = String(m).padStart(2, '0');
      const data = JSON.parse(
        fs.readFileSync(path.join(PUBLIC_ROOT, `data/kpv-book-en/sanctorale-${mm}.json`), 'utf8')
      );
      for (const [mmdd, list] of Object.entries<any[]>(data.entriesByDate ?? {})) {
        for (const entry of list) {
          const hKeys = Object.keys(entry.hours ?? {});
          const pLen = (entry.properSections ?? []).length;
          if (hKeys.length === 0 && pLen === 0) emptyCount += 1;
          for (const [hc, secs] of Object.entries<RawSection[]>(entry.hours ?? {})) {
            for (const sec of secs) {
              const txt = flattenRawSections([sec]);
              if (/Invitatory|Psalm|Canticle/i.test(sec.title)) {
                if ((txt.match(/Glory (?:be )?to the Father/gi) ?? []).length > 1) dupGloryCount += 1;
              }
              if (hc.startsWith('MIDDAY_') && /^Short Reading/i.test(sec.title)) {
                if ((sec.blocks ?? []).some((b: BlockItem) => b.type === 'response')) {
                  fusedDaytimeCount += 1;
                }
              }
              if (hc.startsWith('MIDDAY_') && /^Concluding Prayer/i.test(sec.title)) {
                if (/who lives and reigns with you|through our Lord Jesus Christ, your Son/i.test(txt)) {
                  longDaytimeCollectCount += 1;
                }
              }
            }
          }
          if (mmdd === '01-01') {
            assert.match(
              flattenRawSections(entry.properSections ?? []),
              /fruitful virginity of Blessed Mary|Mother of God/i
            );
          }
        }
      }
    }

    assert.equal(emptyCount, 0);
    assert.equal(dupGloryCount, 0);
    assert.equal(fusedDaytimeCount, 0);
    assert.equal(longDaytimeCollectCount, 0);

    // Check specific Batch 4 additions: 07-09, 07-16, 08-02 Eymard, 10-19 Paul of the Cross, 12-12 Guadalupe
    const m07 = JSON.parse(fs.readFileSync(path.join(PUBLIC_ROOT, 'data/kpv-book-en/sanctorale-07.json'), 'utf8'));
    assert.equal(m07.entriesByDate['07-09'][0].commonRef, 'THANH_TU_DAO');
    assert.ok(m07.entriesByDate['07-16'][0].hours.MORNING_PRAYER?.length >= 6);
    assert.ok(m07.entriesByDate['07-16'][0].hours.MIDDAY_TERCE?.length >= 5);
    assert.ok(m07.entriesByDate['07-16'][0].hours.EVENING_PRAYER_2?.length >= 6);

    const m08 = JSON.parse(fs.readFileSync(path.join(PUBLIC_ROOT, 'data/kpv-book-en/sanctorale-08.json'), 'utf8'));
    assert.ok(
      m08.entriesByDate['08-02'].some(
        (e: any) => /Peter Julian Eymard/i.test(e.title) && e.commonRef === 'THANH_MUC_TU'
      )
    );

    const m10 = JSON.parse(fs.readFileSync(path.join(PUBLIC_ROOT, 'data/kpv-book-en/sanctorale-10.json'), 'utf8'));
    assert.ok(
      m10.entriesByDate['10-19'].some(
        (e: any) => /Paul of the Cross/i.test(e.title) && e.commonRef === 'THANH_MUC_TU'
      )
    );

    const m12 = JSON.parse(fs.readFileSync(path.join(PUBLIC_ROOT, 'data/kpv-book-en/sanctorale-12.json'), 'utf8'));
    assert.ok(m12.entriesByDate['12-12'][0].hours.MORNING_PRAYER?.length >= 6);
    assert.ok(m12.entriesByDate['12-12'][0].hours.MIDDAY_SEXT?.length >= 5);
    assert.ok(m12.entriesByDate['12-12'][0].hours.EVENING_PRAYER_2?.length >= 6);

    // Guardrails: Schema version, branch migration lock, Vincentian EN proper & VI KPV untouched
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.26.3');
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');

    const stVincentRes = await resolveEnglishKpvHourSections({
      resolvedDay: resolveDay('2026-09-27', '08:00', 'CM'),
      activeHour: 'MORNING_PRAYER',
      branchCode: 'CM',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: 'Saint Vincent de Paul, Priest',
      displayedRankCode: 'SOLEMNITY_PROPER',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 27,
    });
    assert.ok(stVincentRes && stVincentRes.sections.length >= 8);
    assert.match(stVincentRes.sourceLabel, /CM & DC Proper|Vincentian Proper/i);

    const viLentDay = resolveDay('2026-03-04', '08:00', 'CM');
    const viLent = await resolveVerbatimPdfHourSections({
      resolvedDay: viLentDay,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: viLentDay.primaryCelebration.slug,
      displayedTitle: viLentDay.primaryCelebration.title,
      displayedRankCode: viLentDay.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(viLent && viLent.sections.length >= 6);
  } finally {
    restore();
  }
});
