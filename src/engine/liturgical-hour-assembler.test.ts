import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  assembleLiturgicalHour,
  resolveLiturgicalAssemblyMode,
} from './liturgical-hour-assembler';
import { resolveLiturgicalDay } from './precedence-engine';
import { buildInstantForLocalDateTime } from './timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { clearKpvBookMemoryCache } from '../lib/kpv-book-loader';
import { resolveCanonicalLiveLiturgyPath } from '../services/app-router';
import {
  clearStaleLocalStorageLiturgicalCaches,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import {
  isSaintCelebrationForBioCard,
  resolveRomanSaintBiography,
} from '../data/roman-saints-biographies';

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
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.26.2');
});
