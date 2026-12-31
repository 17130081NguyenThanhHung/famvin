import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  assembleLiturgicalHour,
  composeSaintHourWithPsalterPsalmody,
  resolveLiturgicalAssemblyMode,
} from './liturgical-hour-assembler';
import { resolveLiturgicalDay } from './precedence-engine';
import { buildInstantForLocalDateTime } from './timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_HOURS_CONTENT,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  clearKpvBookMemoryCache,
  mergeCmsProperOverridesIntoBaseSections,
  selectLohHourSectionsForLanguage,
} from '../lib/kpv-book-loader';
import { resolveCanonicalLiveLiturgyPath } from '../services/app-router';
import {
  clearStaleLocalStorageLiturgicalCaches,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import {
  isSaintCelebrationForBioCard,
  resolveRomanSaintBiography,
} from '../data/roman-saints-biographies';
import { hydrateCmsSnapshot } from '../services/cms-persistence';
import type { HourSectionItem } from '../types/liturgy';

function installFsFetchForKpvData(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const match = urlStr.match(/\/data\/kpv-book\/(.+)$/);
    if (!match) {
      throw new Error(`Unexpected fetch URL in unit test: ${urlStr}`);
    }
    const filePath = path.resolve(process.cwd(), 'public/data/kpv-book', match[1]);
    const raw = await fs.readFile(filePath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
    clearKpvBookMemoryCache();
  };
}

function resolveDay(dateISO: string, timeHHMM = '08:00') {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'vi',
  });
}

test('resolveLiturgicalAssemblyMode enforces the full GILH rank & privileged-season matrix', () => {
  // Solemnity
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'ADVENT',
      month: 12,
      day: 8,
      rankCode: 'SOLEMNITY_GENERAL',
      celebrationSlug: 'immaculate-conception',
    }),
    'SOLEMNITY'
  );

  // Feast of the Lord
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'ORDINARY',
      month: 8,
      day: 6,
      rankCode: 'FEAST_LORD',
      celebrationSlug: 'transfiguration',
    }),
    'FEAST_LORD'
  );

  // Feast of a Saint
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'ADVENT',
      month: 11,
      day: 30,
      rankCode: 'FEAST_GENERAL',
      celebrationSlug: 'st-andrew',
    }),
    'FEAST_SAINT'
  );

  // Memorial in Early Advent (Dec 14 St. John of the Cross) -> MEMORIAL_FULL
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'ADVENT',
      month: 12,
      day: 14,
      rankCode: 'MEMORIAL_OBLIGATORY',
      celebrationSlug: 'st-john-of-the-cross',
    }),
    'MEMORIAL_FULL'
  );

  // Memorial in Late Advent (Dec 17–24) -> MEMORIAL_COMMEMORATION
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'ADVENT',
      month: 12,
      day: 18,
      rankCode: 'MEMORIAL_PROPER',
      celebrationSlug: 'bl-giulia-nemesia-valle',
    }),
    'MEMORIAL_COMMEMORATION'
  );

  // Memorial in Lent -> MEMORIAL_COMMEMORATION
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'LENT',
      month: 3,
      day: 15,
      rankCode: 'MEMORIAL_PROPER',
      celebrationSlug: 'st-louise-de-marillac',
    }),
    'MEMORIAL_COMMEMORATION'
  );

  // Seasonal Weekday Option -> FERIA_SEASONAL
  assert.equal(
    resolveLiturgicalAssemblyMode({
      activeHour: 'MORNING_PRAYER',
      season: 'ADVENT',
      month: 12,
      day: 14,
      rankCode: 'WEEKDAY_ADVENT',
      celebrationSlug: 'seasonal-default',
      optionType: 'SEASONAL_WEEKDAY',
    }),
    'FERIA_SEASONAL'
  );
});

test('2026-12-14 St. John of the Cross (MORNING_PRAYER & EVENING_PRAYER_2): 100% Common of Doctors + Monday Week III Psalter psalmody + Proper Collect (zero Advent mixing)', async () => {
  const restore = installFsFetchForKpvData();
  try {
    const day = resolveDay('2026-12-14', '08:00');
    const johnOpt = day.availableOptions.find((o) => o.celebrationSlug === 'st-john-of-the-cross');
    const weekdayOpt = day.availableOptions.find((o) => o.optionType === 'SEASONAL_WEEKDAY');
    assert.ok(johnOpt, '2026-12-14 must include St. John of the Cross option');
    assert.ok(weekdayOpt, '2026-12-14 must include Seasonal Weekday option');

    // A. Morning Prayer — St. John of the Cross
    const mp = await assembleLiturgicalHour(day, 'MORNING_PRAYER', johnOpt);
    assert.ok(mp, 'Morning Prayer must resolve');
    const mpTitles = mp.sections.map((s) => s.titleByLang.vi);
    const mpAllText = mp.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');

    // Non-psalmody parts strictly from Common of Doctors (THANH_TIEN_SI)
    assert.match(mp.sourceLabel, /Phần Chung Thánh Tiến Sĩ Hội Thánh/i);
    assert.match(mpAllText, /Đức Kitô là nguồn mạch khôn ngoan/i, 'Invitatory must come from Common of Doctors');
    assert.match(mpAllText, /Muôn lạy Đức Kitô đầy nhân hậu/i, 'Hymn must come from Common of Doctors');
    assert.ok(
      mp.sections.some((s) => /Kn\s*7,13-14/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
      `Short Reading must be Kn 7,13-14 from Common of Doctors; got: ${mpTitles.join(' | ')}`
    );
    assert.match(mpAllText, /Các hiền sĩ sẽ chói lọi/i, 'Benedictus antiphon must come from Common of Doctors');

    // Psalmody strictly from Monday Week III 4-Week Psalter (Tv 83, Tc Is 2, Tv 95) — NOT Sunday W1 Tv 62/Tc Đn 3/Tv 149!
    assert.ok(mpTitles.some((t) => /Tv\s*83/i.test(t)), 'Ca vịnh must include Monday W3 Tv 83');
    assert.ok(mpTitles.some((t) => /Tc\s*Is\s*2/i.test(t)), 'Ca vịnh must include Monday W3 Tc Is 2');
    assert.ok(mpTitles.some((t) => /Tv\s*95/i.test(t)), 'Ca vịnh must include Monday W3 Tv 95');
    assert.equal(mpTitles.some((t) => /Tv\s*62/i.test(t)), false, 'Memorial must NOT use Sunday W1 Tv 62');
    assert.equal(mpTitles.some((t) => /Tc\s*Đn\s*3/i.test(t)), false, 'Memorial must NOT use Sunday W1 Tc Đn 3');

    // Proper Collect of St. John of the Cross (and no dangling "Lời nguyện khi không có lời nguyện riêng")
    assert.match(mpAllText, /thánh Gioan.*thánh giá/i, 'Collect must be St. John of the Cross proper Collect');
    assert.equal(
      /lời nguyện khi không có lời nguyện riêng/i.test(mpAllText),
      false,
      'Must never leak placeholder fallback Collect note'
    );

    // Zero Advent Weekday prayer text mixed in
    assert.equal(/Vua sắp ngự đến/i.test(mpAllText), false, 'Must not mix Advent Invitatory');

    // B. Evening Prayer II — St. John of the Cross
    const ep2 = await assembleLiturgicalHour(day, 'EVENING_PRAYER_2', johnOpt);
    assert.ok(ep2, 'Evening Prayer II must resolve');
    const epTitles = ep2.sections.map((s) => s.titleByLang.vi);
    const epAllText = ep2.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.ok(
      ep2.sections.some((s) => /Gc\s*3,17-18/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
      'Evening Reading must be Gc 3,17-18 from Common of Doctors'
    );
    assert.ok(epTitles.some((t) => /Tv\s*122/i.test(t)), 'Evening Ca vịnh must use Monday W3 Tv 122');
    assert.match(epAllText, /thánh Gioan.*thánh giá/i, 'Evening Collect must be St. John of the Cross proper Collect');

    // C. Seasonal Weekday Option (Thứ Hai Tuần III Mùa Vọng) — 100% Advent Weekday, zero Saint text
    const weekdayMp = await assembleLiturgicalHour(day, 'MORNING_PRAYER', weekdayOpt);
    assert.ok(weekdayMp, 'Seasonal Weekday Morning Prayer must resolve');
    const weekdayText = weekdayMp.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.equal(/thánh Gioan.*thánh giá/i.test(weekdayText), false, 'Seasonal Weekday must not contain St. John of the Cross Collect');
    assert.equal(/Đức Kitô là nguồn mạch khôn ngoan/i.test(weekdayText), false, 'Seasonal Weekday must not use Common of Doctors Invitatory');
  } finally {
    restore();
  }
});

test('2026-12-10 Bl. Marc Antonio Durando (Vincentian Early Advent Memorial) & 2026-12-18 Bl. Giulia (Late Advent Commemoration)', async () => {
  const restore = installFsFetchForKpvData();
  try {
    // Dec 10 Durando (Early Advent): Common of Pastors + Thursday W2 Psalter psalmody
    const dec10 = resolveDay('2026-12-10', '08:00');
    const durandoOpt = dec10.availableOptions.find((o) => o.celebrationSlug.includes('durando'));
    assert.ok(durandoOpt, 'Dec 10 must offer Bl. Marc Antonio Durando');
    const dec10Mp = await assembleLiturgicalHour(dec10, 'MORNING_PRAYER', durandoOpt);
    assert.ok(dec10Mp);
    assert.match(dec10Mp.sourceLabel, /Phần Chung Các Thánh Mục Tử/i);
    assert.ok(
      dec10Mp.sections.some((s) => /Dt\s*13,7-9a/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
      'Durando Memorial must use Short Reading Dt 13,7-9a from Common of Pastors'
    );
    assert.equal(
      dec10Mp.sections.some((s) => /Tv\s*62/i.test(s.titleByLang.vi)),
      false,
      'Durando Memorial must swap out Sunday W1 Tv 62 for Thursday W2 Psalter psalmody'
    );

    // Dec 18 Bl. Giulia (Late Advent Dec 17-24): Commemoration mode -> 100% Seasonal Weekday + Saint Collect
    const dec18 = resolveDay('2026-12-18', '08:00');
    const giuliaOpt = dec18.availableOptions.find((o) => o.isCommemoration);
    assert.ok(giuliaOpt, 'Dec 18 must demote Bl. Giulia to Commemoration');
    const dec18Mp = await assembleLiturgicalHour(dec18, 'MORNING_PRAYER', giuliaOpt);
    assert.ok(dec18Mp);
    assert.match(dec18Mp.sourceLabel, /Kỷ niệm/i);
  } finally {
    restore();
  }
});

test('Canonical live URL path in Asia/Ho_Chi_Minh, Saint bio eligibility, and safe cache cleanup', () => {
  // 2026-12-14T01:08:00Z = 2026-12-14 08:08 Asia/Ho_Chi_Minh -> Morning Prayer (/phung-vu/2026-12-14/kinh-sang)
  const vnMorning = new Date('2026-12-14T01:08:00Z');
  assert.equal(
    resolveCanonicalLiveLiturgyPath({ now: vnMorning, timezone: 'Asia/Ho_Chi_Minh', lang: 'vi' }),
    '/phung-vu/2026-12-14/kinh-sang'
  );
  assert.equal(
    resolveCanonicalLiveLiturgyPath({ now: vnMorning, timezone: 'Asia/Ho_Chi_Minh', lang: 'en' }),
    '/en/liturgy/2026-12-14/morning-prayer'
  );

  // Saint Bio Card eligibility & St. John of the Cross bio lookup
  assert.equal(
    isSaintCelebrationForBioCard({
      slug: 'st-john-of-the-cross',
      rankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
    }),
    true
  );
  assert.equal(
    isSaintCelebrationForBioCard({
      slug: 'seasonal-default',
      rankCode: 'WEEKDAY_ADVENT',
      isSeasonalOption: true,
    }),
    false
  );
  const johnBio = resolveRomanSaintBiography({
    slug: 'st-john-of-the-cross',
    title: 'Thánh Gioan Thánh Giá, linh mục, tiến sĩ Hội Thánh',
    sourceMonth: 12,
    sourceDay: 14,
  });
  assert.ok(johnBio);
  assert.equal(johnBio.lifeSpan, '1542 – 1591');
  assert.ok(johnBio.fullBioVi.length >= 2);

  // Stale cache cleanup strictly preserves bookmarks and preferences
  const store = new Map<string, string>([
    ['vincentian_liturgy_cache_v1', 'stale'],
    ['kpv_book_cache_2026-12-13', 'stale'],
    ['vincentian_bookmarks_v1', 'KEEP_BOOKMARKS'],
    ['vincentian_studio_prefs_v1', 'KEEP_PREFS'],
  ]);
  const mockStorage = {
    get length() {
      return store.size;
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  } as Storage;

  const removed = clearStaleLocalStorageLiturgicalCaches(mockStorage);
  assert.equal(removed, 2);
  assert.equal(store.get('vincentian_bookmarks_v1'), 'KEEP_BOOKMARKS');
  assert.equal(store.get('vincentian_studio_prefs_v1'), 'KEEP_PREFS');
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
});

test('GILH Fix 1 (MEMORIAL_FULL — Ordinary Time weekday): MP, EP2 & OOR use weekday 4-week Psalter while keeping Common/Proper non-psalmody parts', async () => {
  const restore = installFsFetchForKpvData();
  try {
    // 2026-09-23: St. Pius of Pietrelcina (Ordinary Time Wednesday Week I — MEMORIAL_OBLIGATORY)
    const day = resolveDay('2026-09-23', '08:00');
    assert.equal(day.primaryCelebration.rankCode, 'MEMORIAL_OBLIGATORY');

    // Morning Prayer -> Wednesday Week I Psalter (Tv 35, Tc Gđt 16, Tv 46), NOT Sunday W1 (Tv 62 / Tc Đn 3 / Tv 149)
    const mp = await assembleLiturgicalHour(day, 'MORNING_PRAYER');
    assert.ok(mp, 'Memorial Morning Prayer must resolve');
    const mpTitles = mp.sections.map((s) => s.titleByLang.vi);
    assert.match(mp.sourceLabel, /Ca vịnh Thánh Vịnh Tuần I · Thứ Tư/i);
    assert.ok(mpTitles.some((t) => /Tv\s*35\b/i.test(t)), `Expected Wednesday W1 Tv 35; got ${mpTitles.join(' | ')}`);
    assert.ok(mpTitles.some((t) => /Tc\s*Gđt\s*16/i.test(t)), `Expected Wednesday W1 Tc Gđt 16; got ${mpTitles.join(' | ')}`);
    assert.ok(mpTitles.some((t) => /Tv\s*46\b/i.test(t)), `Expected Wednesday W1 Tv 46; got ${mpTitles.join(' | ')}`);
    assert.equal(mpTitles.some((t) => /Tv\s*62\b/i.test(t)), false, 'Memorial must NOT use Sunday W1 Tv 62');
    assert.ok(
      mp.sections.some((s) => /Dt\s*13,7-9a/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
      'Memorial Morning Prayer must keep Common of Pastors Short Reading'
    );

    // Evening Prayer II -> Wednesday Week I Psalter (Tv 26, Tc Cl 1), NOT Common of Pastors (Tv 14 / Tv 111)
    const ep2 = await assembleLiturgicalHour(day, 'EVENING_PRAYER_2');
    assert.ok(ep2, 'Memorial Evening Prayer II must resolve');
    const ep2Titles = ep2.sections.map((s) => s.titleByLang.vi);
    assert.match(ep2.sourceLabel, /Ca vịnh Thánh Vịnh Tuần I · Thứ Tư/i);
    assert.ok(ep2Titles.some((t) => /Tv\s*26\b/i.test(t)), `Expected Wednesday W1 Tv 26; got ${ep2Titles.join(' | ')}`);
    assert.ok(ep2Titles.some((t) => /Tc\s*Cl\s*1/i.test(t)), `Expected Wednesday W1 Tc Cl 1; got ${ep2Titles.join(' | ')}`);
    assert.equal(ep2Titles.some((t) => /Tv\s*14\b/i.test(t)), false, 'Memorial EP2 must NOT use Common Tv 14');
    assert.ok(
      ep2.sections.some((s) => /1\s*Pr\s*5,1-4/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
      'Memorial EP2 must keep Common of Pastors Short Reading'
    );

    // Office of Readings -> Wednesday Week I Psalter (Tv 17), NOT Common of Pastors (Tv 20 / Tv 91)
    const oor = await assembleLiturgicalHour(day, 'OFFICE_OF_READINGS');
    assert.ok(oor, 'Memorial Office of Readings must resolve');
    const oorTitles = oor.sections.map((s) => s.titleByLang.vi);
    assert.match(oor.sourceLabel, /Ca vịnh Thánh Vịnh Tuần I · Thứ Tư/i);
    assert.ok(oorTitles.some((t) => /Tv\s*17\b/i.test(t)), `Expected Wednesday W1 Tv 17; got ${oorTitles.join(' | ')}`);
    assert.equal(oorTitles.some((t) => /Tv\s*20\b/i.test(t)), false, 'Memorial OOR must NOT use Common Tv 20');
  } finally {
    restore();
  }
});

test('GILH Fix 1 (FEAST_SAINT): MP keeps Sunday Week I, EP2 & OOR keep Common of Saints psalmody (never swapped to weekday psalter or mislabeled)', async () => {
  const restore = installFsFetchForKpvData();
  try {
    // 2026-08-24: St. Bartholomew, Apostle (FEAST — Ordinary Time Monday Week I)
    const day = resolveDay('2026-08-24', '08:00');
    assert.equal(day.primaryCelebration.slug, 'st-bartholomew');
    assert.equal(day.primaryCelebration.rankCode, 'FEAST');

    // Morning Prayer -> Sunday Week I (Tv 62, Tc Đn 3, Tv 149)
    const mp = await assembleLiturgicalHour(day, 'MORNING_PRAYER');
    assert.ok(mp, 'Feast Morning Prayer must resolve');
    const mpTitles = mp.sections.map((s) => s.titleByLang.vi);
    assert.ok(mpTitles.some((t) => /Tv\s*62\b/i.test(t)), `Feast MP must use Sunday W1 Tv 62; got ${mpTitles.join(' | ')}`);
    assert.ok(mpTitles.some((t) => /Tc\s*Đn\s*3/i.test(t)), `Feast MP must use Sunday W1 Tc Đn 3; got ${mpTitles.join(' | ')}`);
    assert.ok(mpTitles.some((t) => /Tv\s*149\b/i.test(t)), `Feast MP must use Sunday W1 Tv 149; got ${mpTitles.join(' | ')}`);
    assert.match(mp.sourceLabel, /Ca vịnh Chúa Nhật Tuần I/i);
    assert.equal(/Thứ Hai/i.test(mp.sourceLabel), false, 'Feast MP label must not cite weekday psalter');

    // Evening Prayer II -> Common of Apostles psalmody (Tv 115, Tv 125, Tc Ep 1, 3-10), NOT Monday W1 psalter
    const ep2 = await assembleLiturgicalHour(day, 'EVENING_PRAYER_2');
    assert.ok(ep2, 'Feast Evening Prayer II must resolve');
    const ep2Titles = ep2.sections.map((s) => s.titleByLang.vi);
    assert.ok(ep2Titles.some((t) => /Tv\s*115\b/i.test(t)), `Feast EP2 must keep Common Tv 115; got ${ep2Titles.join(' | ')}`);
    assert.ok(ep2Titles.some((t) => /Tv\s*125\b/i.test(t)), `Feast EP2 must keep Common Tv 125; got ${ep2Titles.join(' | ')}`);
    assert.ok(ep2Titles.some((t) => /Tc\s*Ep\s*1/i.test(t)), `Feast EP2 must keep Common Tc Ep 1; got ${ep2Titles.join(' | ')}`);
    assert.equal(/Ca vịnh Thánh Vịnh Tuần/i.test(ep2.sourceLabel), false, `Feast EP2 label must NOT append weekday psalter; got: ${ep2.sourceLabel}`);

    // Office of Readings -> Common of Apostles psalmody (Tv 18A, Tv 63, Tv 96), NOT Monday W1 psalter
    const oor = await assembleLiturgicalHour(day, 'OFFICE_OF_READINGS');
    assert.ok(oor, 'Feast Office of Readings must resolve');
    const oorTitles = oor.sections.map((s) => s.titleByLang.vi);
    assert.ok(oorTitles.some((t) => /Tv\s*18A\b/i.test(t)), `Feast OOR must keep Common Tv 18A; got ${oorTitles.join(' | ')}`);
    assert.ok(oorTitles.some((t) => /Tv\s*63\b/i.test(t)), `Feast OOR must keep Common Tv 63; got ${oorTitles.join(' | ')}`);
    assert.ok(oorTitles.some((t) => /Tv\s*96\b/i.test(t)), `Feast OOR must keep Common Tv 96; got ${oorTitles.join(' | ')}`);
    assert.equal(/Ca vịnh Thánh Vịnh Tuần/i.test(oor.sourceLabel), false, `Feast OOR label must NOT append weekday psalter; got: ${oor.sourceLabel}`);
  } finally {
    restore();
  }
});

test('GILH Fixes 2 & 3 (SOLEMNITY_PROPER 27/09 St. Vincent de Paul CM): Full Sunday W1 MP, Gradual Sext/None, Common EP2, and legacy svp-mp-1 stub skipped', async () => {
  const restore = installFsFetchForKpvData();
  try {
    // Fix 3a: Abbreviated 1-section seed override must be removed from INITIAL_HOURS_CONTENT
    assert.equal(
      INITIAL_HOURS_CONTENT['st-vincent-de-paul'],
      undefined,
      'INITIAL_HOURS_CONTENT must not carry abbreviated svp-mp-1 stub'
    );

    // Check both 2026-09-27 (Sunday) and 2027-09-27 (Monday W2 weekday) so weekday psalter bleed is impossible
    for (const dateISO of ['2026-09-27', '2027-09-27']) {
      const day = resolveDay(dateISO, '08:00');
      assert.equal(day.primaryCelebration.slug, 'st-vincent-de-paul');
      assert.equal(day.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

      // Morning Prayer -> Full Sunday Week I (Tv 62, Tc Đn 3, Tv 149) + Common of Pastors + St. Vincent proper Collect & Antiphon
      const mp = await assembleLiturgicalHour(day, 'MORNING_PRAYER');
      assert.ok(mp, `${dateISO} St. Vincent Morning Prayer must resolve`);
      const mpTitles = mp.sections.map((s) => s.titleByLang.vi);
      const mpText = mp.sections
        .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
        .join('\n');
      assert.ok(mpTitles.some((t) => /Tv\s*62\b/i.test(t)), `${dateISO} MP must include Sunday W1 Tv 62`);
      assert.ok(mpTitles.some((t) => /Tc\s*Đn\s*3/i.test(t)), `${dateISO} MP must include Sunday W1 Tc Đn 3`);
      assert.ok(mpTitles.some((t) => /Tv\s*149\b/i.test(t)), `${dateISO} MP must include Sunday W1 Tv 149`);
      assert.equal(mp.sections.some((s) => s.id === 'svp-mp-1'), false, 'Must never render legacy svp-mp-1 stub');
      assert.match(mpText, /Thánh Vinh Sơn là người an ủi kẻ ưu phiền/i, `${dateISO} MP must include St. Vincent proper Benedictus antiphon`);
      assert.match(mpText, /thánh Vinh Sơn Phaolô linh mục/i, `${dateISO} MP must include St. Vincent proper Collect`);

      // Fix 3b: Verify legacy cached svp-mp-1 stub from IndexedDB is ignored by merger & language selector
      const legacyStub: HourSectionItem[] = [
        {
          id: 'svp-mp-1',
          titleByLang: { vi: 'Kinh Sáng Đại Lễ Thánh Vinh Sơn Phaolô (27/9)' },
          citation: 'Kinh Riêng Tu Hội CM & DC',
          blocksByLang: { vi: [{ type: 'rubric', text: 'Legacy stub' }] },
        },
      ];
      const merged = mergeCmsProperOverridesIntoBaseSections(mp.sections, legacyStub);
      assert.equal(merged.length, mp.sections.length);
      assert.equal(merged.some((s) => s.id === 'svp-mp-1'), false, 'mergeCmsProperOverridesIntoBaseSections must ignore svp-mp-1');

      const selected = selectLohHourSectionsForLanguage({
        lang: 'vi',
        bilingualEnabled: false,
        secondaryLanguage: 'en',
        customPsalterHourSections: null,
        cmsProperOverrideSections: legacyStub,
        hasFullLocalizedCmsProperOverride: false,
        verbatimViSections: mp.sections,
        englishSections: null,
      });
      assert.ok(selected.sections.some((s) => /Tv\s*62\b/i.test(s.titleByLang.vi)));
      assert.equal(selected.sections.some((s) => s.id === 'svp-mp-1'), false);

      // Midday Sext -> Gradual/Complementary psalms (Tv 122–124) + Common of Pastors Reading (1 Tm 1,12), NEVER weekday psalter or Terce Tv 119
      const sext = await assembleLiturgicalHour(day, 'MIDDAY_SEXT');
      assert.ok(sext, `${dateISO} St. Vincent Midday Sext must resolve`);
      const sextTitles = sext.sections.map((s) => s.titleByLang.vi);
      assert.ok(sextTitles.some((t) => /Tv\s*122\b/i.test(t)), `${dateISO} Sext must include Gradual Tv 122; got ${sextTitles.join(' | ')}`);
      assert.ok(sextTitles.some((t) => /Tv\s*123\b/i.test(t)), `${dateISO} Sext must include Gradual Tv 123; got ${sextTitles.join(' | ')}`);
      assert.ok(sextTitles.some((t) => /Tv\s*124\b/i.test(t)), `${dateISO} Sext must include Gradual Tv 124; got ${sextTitles.join(' | ')}`);
      assert.equal(sextTitles.some((t) => /Tv\s*119\b/i.test(t)), false, `${dateISO} Sext must NOT copy Terce Tv 119`);
      assert.ok(
        sext.sections.some((s) => /1\s*Tm\s*1,12/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
        `${dateISO} Sext must preserve Common of Pastors Short Reading 1 Tm 1,12`
      );

      // Midday None -> Gradual/Complementary psalms (Tv 125–127) + Common of Pastors Reading (1 Tm 3,13), NEVER weekday psalter or Terce Tv 119
      const none = await assembleLiturgicalHour(day, 'MIDDAY_NONE');
      assert.ok(none, `${dateISO} St. Vincent Midday None must resolve`);
      const noneTitles = none.sections.map((s) => s.titleByLang.vi);
      assert.ok(noneTitles.some((t) => /Tv\s*125\b/i.test(t)), `${dateISO} None must include Gradual Tv 125; got ${noneTitles.join(' | ')}`);
      assert.ok(noneTitles.some((t) => /Tv\s*126\b/i.test(t)), `${dateISO} None must include Gradual Tv 126; got ${noneTitles.join(' | ')}`);
      assert.ok(noneTitles.some((t) => /Tv\s*127\b/i.test(t)), `${dateISO} None must include Gradual Tv 127; got ${noneTitles.join(' | ')}`);
      assert.equal(noneTitles.some((t) => /Tv\s*119\b/i.test(t)), false, `${dateISO} None must NOT copy Terce Tv 119`);
      assert.ok(
        none.sections.some((s) => /1\s*Tm\s*3,13/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
        `${dateISO} None must preserve Common of Pastors Short Reading 1 Tm 3,13`
      );

      // Evening Prayer II -> Common of Pastors (Tv 14 (15), Tv 111 (112), Tc Kh 15,3-4), NOT weekday psalter
      const ep2 = await assembleLiturgicalHour(day, 'EVENING_PRAYER_2');
      assert.ok(ep2, `${dateISO} St. Vincent Evening Prayer II must resolve`);
      const ep2Titles = ep2.sections.map((s) => s.titleByLang.vi);
      assert.ok(ep2Titles.some((t) => /Tv\s*14\b/i.test(t)), `${dateISO} EP2 must include Common Tv 14 (15); got ${ep2Titles.join(' | ')}`);
      assert.ok(ep2Titles.some((t) => /Tv\s*111\b/i.test(t)), `${dateISO} EP2 must include Common Tv 111 (112); got ${ep2Titles.join(' | ')}`);
      assert.ok(ep2Titles.some((t) => /Tc\s*Kh\s*15,3-4/i.test(t)), `${dateISO} EP2 must include Common Tc Kh 15,3-4; got ${ep2Titles.join(' | ')}`);
      assert.equal(ep2Titles.some((t) => /Tv\s*44\b/i.test(t)), false, `${dateISO} EP2 must NOT swap to Monday W2 Tv 44`);
    }

    // Fix 3c: Verify cms-persistence hydrateCmsSnapshot strips legacy svp-mp-1 from cached IndexedDB snapshots
    const hydrated = hydrateCmsSnapshot(
      {
        version: 1,
        isInitialized: false,
        deletedIds: [],
        customFonts: [],
        moduleVisibility: {
          liturgyHours: true,
          massReadings: true,
          heritageLibrary: true,
          heritageSaints: true,
          heritageSuperiors: true,
          heritageProvinces: true,
          vincentianPrayers: true,
        },
        branches: [],
        languages: [],
        celebrations: [],
        overrides: [],
        ranks: INITIAL_RANKS,
        saints: [],
        books: [],
        superiors: [],
        provinces: [],
        prayers: [],
        prayerCategories: [],
        hoursContent: INITIAL_HOURS_CONTENT,
        massContent: {},
        uiTranslations: {},
        pageBanners: {},
      },
      {
        version: 2,
        isInitialized: true,
        hoursContent: {
          'st-vincent-de-paul': {
            MORNING_PRAYER: [
              {
                id: 'svp-mp-1',
                titleByLang: { vi: 'Legacy stub' },
                blocksByLang: { vi: [{ type: 'rubric', text: 'Legacy' }] },
              },
            ],
          },
        },
      }
    );
    assert.equal(
      hydrated.hoursContent['st-vincent-de-paul'],
      undefined,
      'hydrateCmsSnapshot must strip legacy svp-mp-1 stub from st-vincent-de-paul hoursContent'
    );

    // Fix 2 direct unit check: Sparse Common (e.g. THANH_TU_DAO Sext = []) for SOLEMNITY / FEAST_LORD uses
    // solemnityMiddayFallbackSections instead of weekday psalterSections
    const composedSparseSolemnity = composeSaintHourWithPsalterPsalmody({
      activeHour: 'MIDDAY_SEXT',
      assemblyMode: 'SOLEMNITY',
      commonSections: [],
      psalterSections: [
        { id: 'wk-hymn', title: 'Thánh Thi · Giờ Sáu', blocks: [{ type: 'verse', lines: ['Weekday hymn'] }] },
        { id: 'wk-ps', title: 'Tv 118 (119), 65-72', blocks: [{ type: 'verse', lines: ['Weekday psalm'] }] },
      ],
      solemnityMiddayFallbackSections: [
        { id: 'sol-hymn', title: 'Thánh Thi · Giờ Sáu', blocks: [{ type: 'verse', lines: ['Solemnity hymn'] }] },
        { id: 'sol-ps1', title: 'Tv 122 (123)', blocks: [{ type: 'verse', lines: ['Con ngước mắt'] }] },
        { id: 'sol-ps2', title: 'Tv 123 (124)', blocks: [{ type: 'verse', lines: ['Nếu mà Chúa'] }] },
        { id: 'sol-ps3', title: 'Tv 124 (125)', blocks: [{ type: 'verse', lines: ['Ai tin tưởng'] }] },
      ],
      saintTitle: 'Thánh Tử Đạo',
      saintIdPrefix: 'test-sparse-solemnity',
      season: 'ORDINARY',
      dateISO: '2026-09-27',
    });
    const sparseTitles = composedSparseSolemnity.map((s) => s.title);
    assert.ok(sparseTitles.some((t) => /Tv\s*122/i.test(t)), 'Sparse Solemnity Sext must use solemnityMiddayFallbackSections Tv 122');
    assert.equal(sparseTitles.some((t) => /Tv\s*118/i.test(t)), false, 'Sparse Solemnity Sext must NEVER fall back to weekday psalter Tv 118');
  } finally {
    restore();
  }
});
