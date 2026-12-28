import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  applyFirstHourOfDayToHourItems,
  getInvitatoryToggleLabels,
} from '../data/invitatory-psalms';
import { computeSeasonalContext } from '../engine/easter-calendar';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { HourSectionItem, LiturgicalHourType } from '../types/liturgy';
import {
  clearKpvBookMemoryCache,
  formatComplineSourceLabel,
  resolveComplineDayKey,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';
import { normalizeDisplayBlocks } from './liturgy-block-format';

function installPublicFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const cleaned = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const rel = cleaned.startsWith('/') ? cleaned.slice(1) : cleaned;
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      return new Response(content, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

function resolveDay(
  dateISO: string,
  opts?: { time?: string; branchCode?: string; lang?: string }
) {
  return resolveLiturgicalDay({
    instant: new Date(`${dateISO}T${opts?.time ?? '09:00:00'}+07:00`),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: opts?.branchCode ?? 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: opts?.lang ?? 'vi',
  });
}

function flattenVi(sections: HourSectionItem[]): string {
  return sections
    .map((s) => {
      const blocks = (s.blocksByLang.vi ?? [])
        .flatMap((b) => [
          b.text ?? '',
          b.leader ?? '',
          b.people ?? '',
          ...(b.lines ?? []),
        ])
        .join(' ');
      return `${s.titleByLang.vi ?? ''} ${s.citation ?? ''} ${blocks}`;
    })
    .join('\n');
}

// ============================================================================
// 1. FOUR VIETNAMESE KPV.VN ACCURACY FIXES (REUSABLE ACROSS ALL YEARS)
// ============================================================================

test('Fix 1 — Dec 28 (Holy Innocents) Morning Prayer Intercessions use kpv.vn Martyrs proper for all years while Evening Prayer II keeps Octave response', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Verify across multiple years (2026 Mon, 2027 Tue) — reusable for every non-Sunday Dec 28
    for (const dateISO of ['2026-12-28', '2027-12-28']) {
      const dayMp = resolveDay(dateISO, { time: '06:30:00' });
      const mp = await resolveVerbatimPdfHourSections({
        resolvedDay: dayMp,
        activeHour: 'MORNING_PRAYER',
      });
      assert.ok(mp, `${dateISO} MORNING_PRAYER must resolve`);

      const intercessionsSec = mp.sections.find((s) =>
        /^lời cầu$/i.test((s.titleByLang.vi ?? '').trim())
      );
      assert.ok(intercessionsSec, `${dateISO} MORNING_PRAYER must have Lời cầu section`);

      const viBlocks = normalizeDisplayBlocks(
        intercessionsSec.blocksByLang.vi ?? [],
        intercessionsSec.titleByLang.vi
      );
      const flatMp = flattenVi([intercessionsSec]);

      // Exact opening invitation
      assert.ok(
        flatMp.includes(
          'Đức Ki-tô, Vị Chứng Nhân trung thành, đã ban cho các thánh tử đạo lòng dũng cảm để làm chứng cho Tin Mừng. Chúng ta hãy chúc tụng Người và tung hô :'
        ),
        `${dateISO} Lauds Lời cầu must contain exact kpv.vn opening invitation`
      );

      // Exact congregational response (INTERCESSION_RESPONSE)
      const responseBlock = viBlocks.find(
        (b) => b.type === 'rubric' && b.label === 'INTERCESSION_RESPONSE'
      );
      assert.ok(responseBlock, `${dateISO} Lauds Lời cầu must parse INTERCESSION_RESPONSE block`);
      assert.equal(
        responseBlock.text,
        'Chúa đã đổ máu đào cứu chuộc chúng con, xin nhậm lời chúng con cầu nguyện.'
      );

      // Exact 4 petitions
      const petitions = viBlocks.filter((b) => b.type === 'verse' && b.label === 'PETITION');
      assert.equal(petitions.length, 4, `${dateISO} Lauds Lời cầu must have exactly 4 petitions`);
      assert.ok(
        flatMp.includes('Các thánh tử đạo đã tự nguyện hy sinh mạng sống mình để làm chứng cho đức tin') &&
          flatMp.includes('xin Chúa cho lòng trí chúng con được tự do hoàn toàn.')
      );
      assert.ok(
        flatMp.includes('Các thánh tử đạo đã đổ máu mình để tuyên xưng Danh Thánh') &&
          flatMp.includes('xin ban cho chúng con một đức tin bền vững.')
      );
      assert.ok(
        flatMp.includes('Các thánh tử đạo đã vác thập giá theo chân Chúa') &&
          flatMp.includes('xin cho chúng con biết can đảm chấp nhận mọi đau thương của cuộc đời.')
      );
      assert.ok(
        flatMp.includes('Các thánh tử đạo đã nhuộm áo mình trong máu Con Chiên') &&
          flatMp.includes('xin cho chúng con thoát khỏi mọi cạm bẫy của thế gian này.')
      );

      // Must NOT contain Evening Prayer response
      assert.equal(
        flatMp.includes('Nguyện xin ân sủng Đức Kitô tồn tại nơi chúng con.'),
        false,
        `${dateISO} Lauds Lời cầu must NOT use Evening Prayer response`
      );

      // Evening Prayer II must KEEP its canonical Octave response
      const dayEp = resolveDay(dateISO, { time: '17:30:00' });
      const ep = await resolveVerbatimPdfHourSections({
        resolvedDay: dayEp,
        activeHour: 'EVENING_PRAYER_2',
      });
      assert.ok(ep, `${dateISO} EVENING_PRAYER_2 must resolve`);
      const epIntercessions = ep.sections.find((s) =>
        /^lời cầu$/i.test((s.titleByLang.vi ?? '').trim())
      );
      assert.ok(epIntercessions, `${dateISO} EVENING_PRAYER_2 must have Lời cầu section`);
      const flatEp = flattenVi([epIntercessions]);
      assert.ok(
        flatEp.includes('Nguyện xin ân sủng Đức Kitô tồn tại nơi chúng con.'),
        `${dateISO} Vespers Lời cầu must preserve Octave response`
      );
      assert.equal(
        flatEp.includes('Chúa đã đổ máu đào cứu chuộc chúng con'),
        false,
        `${dateISO} Vespers Lời cầu must NOT use Lauds Martyrs response`
      );
    }
  } finally {
    restore();
  }
});

test('Fix 2 — Dec 28 Midday (Terce, Sext, None) short readings & responsories match kpv.vn for all years', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    const cases: Array<{
      hour: LiturgicalHourType;
      time: string;
      citation: string;
      reading: string;
      respX: string;
      respD: string;
    }> = [
      {
        hour: 'MIDDAY_TERCE',
        time: '09:00:00',
        citation: 'x. Ac 1,16',
        reading:
          'Tôi khóc ròng khóc rã, cặp mắt tôi suối lệ tuôn trào. Con cái tôi phải mồ côi cô độc, bởi chưng thù địch quá hung tàn.',
        respX: 'Chúa đã mặc cho các ngài áo choàng rực rỡ,',
        respD: 'và đội cho các ngài triều thiên vinh quang.',
      },
      {
        hour: 'MIDDAY_SEXT',
        time: '12:00:00',
        citation: 'Ac 2,11',
        reading:
          'Suối lệ tuôn trào đến mòn đôi mắt, ruột gan tôi đòi đoạn, tâm can tôi rối bời ; vì con gái dân tôi rã rời tan nát, còn lũ sơ sinh và bầy trẻ dại gục ngã khắp quảng trường.',
        respX: 'Người công chính được sống mãi muôn đời,',
        respD: 'vì Thiên Chúa là phần thưởng của họ.',
      },
      {
        hour: 'MIDDAY_NONE',
        time: '15:00:00',
        citation: 'Gr 31,16a.17a',
        reading:
          'Đức Chúa phán thế này : Thôi đừng than khóc nữa, hãy lau khô dòng lệ trên đôi mắt, vì công lao của ngươi sẽ được đền bù, tương lai ngươi sẽ tràn trề hy vọng.',
        respX: 'Kẻ hiếu trung hãy vui mừng rạng rỡ,',
        respD: 'nào phủ phục mà cất tiếng reo hò.',
      },
    ];

    for (const dateISO of ['2026-12-28', '2027-12-28']) {
      for (const c of cases) {
        const day = resolveDay(dateISO, { time: c.time });
        const res = await resolveVerbatimPdfHourSections({
          resolvedDay: day,
          activeHour: c.hour,
        });
        assert.ok(res, `${dateISO} ${c.hour} must resolve`);

        const readingSec = res.sections.find((s) =>
          /^lời chúa/i.test((s.titleByLang.vi ?? '').trim())
        );
        assert.ok(readingSec, `${dateISO} ${c.hour} must have Lời Chúa`);
        assert.equal(readingSec.citation, c.citation);
        assert.ok(
          flattenVi([readingSec]).includes(c.reading),
          `${dateISO} ${c.hour} reading text mismatch`
        );

        const respSec = res.sections.find((s) =>
          /^xướng đáp$/i.test((s.titleByLang.vi ?? '').trim())
        );
        assert.ok(respSec, `${dateISO} ${c.hour} must have Xướng đáp`);
        const respBlocks = normalizeDisplayBlocks(
          respSec.blocksByLang.vi ?? [],
          respSec.titleByLang.vi
        );
        const xBlk = respBlocks.find((b) => b.label === 'RESPONSORY_X');
        const dBlk = respBlocks.find((b) => b.label === 'RESPONSORY_D');
        assert.equal(xBlk?.text, c.respX, `${dateISO} ${c.hour} X: line mismatch`);
        assert.equal(dBlk?.text, c.respD, `${dateISO} ${c.hour} Đ: line mismatch`);
      }
    }
  } finally {
    restore();
  }
});

test('Fix 3 — Non-Saturday Solemnity Vigil Night Prayer (e.g. Thu 2026-12-31) uses day key 6 (Tv 4 + Tv 133) WITHOUT printing Thứ Bảy / Saturday across all 5 languages', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // 2026-12-31 is Thursday (dayOfWeek === 4), Eve of Mary Mother of God Solemnity
    const dec31Vi = resolveDay('2026-12-31', { time: '21:30:00', lang: 'vi' });
    assert.equal(resolveComplineDayKey(dec31Vi, 4), '6');

    const nightVi = await resolveVerbatimPdfHourSections({
      resolvedDay: dec31Vi,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(nightVi, '2026-12-31 VI NIGHT_PRAYER must resolve');
    const txtVi = flattenVi(nightVi.sections);
    assert.match(txtVi, /Tv 4\b/i);
    assert.match(txtVi, /Tv 133/i);
    assert.doesNotMatch(
      nightVi.sourceLabel,
      /Thứ Bảy|Saturday/i,
      `Thu 2026-12-31 VI sourceLabel must NOT mention Thứ Bảy: ${nightVi.sourceLabel}`
    );
    assert.match(
      nightVi.sourceLabel,
      /^Kinh Tối · Vọng Lễ Trọng \(.+\)/,
      `Thu 2026-12-31 VI sourceLabel must start with "Kinh Tối · Vọng Lễ Trọng (<tên lễ>)", got: ${nightVi.sourceLabel}`
    );

    // Verify EN, FR, ES, IT localized Vigil source labels never print Saturday / Thứ Bảy on Thursday
    const localizedChecks: Array<{ lang: string; expectedRe: RegExp }> = [
      { lang: 'en', expectedRe: /^Night Prayer · Vigil of Solemnity \(.+\)/ },
      { lang: 'fr', expectedRe: /^Complies · Vigile de Solennité \(.+\)/ },
      { lang: 'es', expectedRe: /^Completas · Vigilia de Solemnidad \(.+\)/ },
      { lang: 'it', expectedRe: /^Compieta · Vigilia di Solennità \(.+\)/ },
    ];
    for (const check of localizedChecks) {
      const dayLang = resolveDay('2026-12-31', { time: '21:30:00', lang: check.lang });
      const enNight = await resolveEnglishKpvHourSections({
        resolvedDay: dayLang,
        activeHour: 'NIGHT_PRAYER',
        languageCode: check.lang,
      });
      assert.ok(enNight, `2026-12-31 ${check.lang} NIGHT_PRAYER must resolve`);
      assert.doesNotMatch(
        enNight.sourceLabel,
        /Saturday|Thứ Bảy|Samedi|Sábado|Sabato/i,
        `Thu 2026-12-31 (${check.lang}) must NOT print Saturday: ${enNight.sourceLabel}`
      );
      assert.match(enNight.sourceLabel, check.expectedRe);

      // Direct unit test of formatComplineSourceLabel helper
      const directLabel = formatComplineSourceLabel({
        resolvedDay: dayLang,
        complineDayKey: '6',
        todayDayOfWeek: 4,
        dayName: 'Saturday Evening',
        lang: check.lang,
      });
      assert.match(directLabel, check.expectedRe);
      assert.doesNotMatch(directLabel, /Saturday|Thứ Bảy|Samedi|Sábado|Sabato/i);
    }

    // Actual Saturday evening (2026-12-26 Sat, dayOfWeek === 6) legitimately retains Thứ Bảy
    const dec26Sat = resolveDay('2026-12-26', { time: '21:30:00', lang: 'vi' });
    const satNightVi = await resolveVerbatimPdfHourSections({
      resolvedDay: dec26Sat,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(satNightVi);
    assert.match(satNightVi.sourceLabel, /Thứ Bảy/i);
  } finally {
    restore();
  }
});

test('Fix 4 — Citations with restored hyphens in season-advent-christmas.json (Dec 30 EP2: 2Pr 1,3-4; Dec 31 MP: Is 4,2-3)', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    const dec30Ep2 = await resolveVerbatimPdfHourSections({
      resolvedDay: resolveDay('2026-12-30', { time: '17:30:00' }),
      activeHour: 'EVENING_PRAYER_2',
    });
    assert.ok(dec30Ep2);
    const dec30Text = flattenVi(dec30Ep2.sections);
    assert.match(dec30Text, /2Pr 1,3-4/);
    assert.doesNotMatch(dec30Text, /2Pr 1,34\b/);

    const dec31Mp = await resolveVerbatimPdfHourSections({
      resolvedDay: resolveDay('2026-12-31', { time: '06:30:00' }),
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(dec31Mp);
    const dec31Text = flattenVi(dec31Mp.sections);
    assert.match(dec31Text, /Is 4,2-3/);
    assert.doesNotMatch(dec31Text, /Is 4,23\b/);
  } finally {
    restore();
  }
});

// ============================================================================
// 2. PRECEDENCE, TRANSFER RULES, BRANCH CM vs DC, PSALTER WEEK & FIRST HOUR
// ============================================================================

test('Precedence & Transfer Rules — All Saints, CM vs DC Founders, Immaculate Conception 2024, Annunciation 2027 & 2029, Chair of St. Peter in Lent, Holy Innocents', () => {
  // 1. 2026-11-01 (Sunday): Solemnity of All Saints outranks Ordinary Time Sunday
  const nov1 = resolveDay('2026-11-01', { branchCode: 'CM' });
  assert.equal(nov1.primaryCelebration.slug, 'all-saints');
  assert.equal(nov1.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(nov1.primaryCelebration.color, 'WHITE');

  // 2. 2026-09-27 (Sunday): CM vs DC
  // CM elevates St. Vincent de Paul (27/09) to SOLEMNITY_PROPER -> outranks Ordinary Sunday!
  const sep27Cm = resolveDay('2026-09-27', { branchCode: 'CM' });
  assert.equal(sep27Cm.primaryCelebration.slug, 'st-vincent-de-paul');
  assert.equal(sep27Cm.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

  // DC does NOT elevate 27/09 to Solemnity -> Ordinary Sunday wins primary, St. Vincent remains selectable
  const sep27Dc = resolveDay('2026-09-27', { branchCode: 'DC' });
  assert.equal(sep27Dc.primaryCelebration.slug, 'seasonal-default');
  assert.equal(sep27Dc.primaryCelebration.rankCode, 'SUNDAY_ORDINARY');
  assert.ok(
    sep27Dc.availableOptions.some((o) => o.celebrationSlug === 'st-vincent-de-paul'),
    'DC on 2026-09-27 must keep St. Vincent de Paul selectable in availableOptions'
  );

  // 3. 2026-05-09 (Saturday): DC vs CM
  // DC elevates St. Louise de Marillac (09/05) to SOLEMNITY_PROPER -> wins primary (with First Vespers on 08/05)
  const may9Dc = resolveDay('2026-05-09', { branchCode: 'DC' });
  assert.equal(may9Dc.primaryCelebration.slug, 'st-louise-de-marillac');
  assert.equal(may9Dc.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  const may8EveDc = resolveDay('2026-05-08', { time: '17:30:00', branchCode: 'DC' });
  assert.equal(may8EveDc.hasFirstVespersEve, true);
  assert.equal(may8EveDc.firstVespersContext?.celebration.slug, 'st-louise-de-marillac');

  // CM keeps St. Louise as Vincentian Proper Memorial (not Solemnity) -> Easter weekday wins primary, Louise in options
  const may9Cm = resolveDay('2026-05-09', { branchCode: 'CM' });
  assert.notEqual(may9Cm.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  assert.ok(
    may9Cm.availableOptions.some((o) => o.celebrationSlug === 'st-louise-de-marillac'),
    'CM on 2026-05-09 must expose St. Louise de Marillac in availableOptions'
  );

  // 4. 2024-12-08 -> 2024-12-09: Immaculate Conception falls on 2nd Sunday of Advent -> transferred to Monday Dec 9
  const dec8_2024 = resolveDay('2024-12-08', { branchCode: 'CM' });
  assert.equal(dec8_2024.primaryCelebration.rankCode, 'SUNDAY_ADVENT_LENT_EASTER');
  assert.ok(
    dec8_2024.transferredOutCelebrations?.some(
      (t) => t.slug === 'immaculate-conception' && t.observedDateISO === '2024-12-09'
    ),
    '2024-12-08 must record Immaculate Conception transferred out to 2024-12-09'
  );
  const dec9_2024 = resolveDay('2024-12-09', { branchCode: 'CM' });
  assert.equal(dec9_2024.primaryCelebration.slug, 'immaculate-conception');
  assert.equal(dec9_2024.primaryCelebration.rankCode, 'SOLEMNITY_GENERAL');
  assert.equal(dec9_2024.transferredFromISO, '2024-12-08');

  // 5. 2027-03-25 -> 2027-04-05: Annunciation falls on Holy Thursday 2027 (Easter Mar 28) -> transferred to Mon Apr 5
  const mar25_2027 = resolveDay('2027-03-25', { branchCode: 'CM' });
  assert.notEqual(mar25_2027.primaryCelebration.slug, 'annunciation');
  assert.ok(
    mar25_2027.transferredOutCelebrations?.some(
      (t) => t.slug === 'annunciation' && t.observedDateISO === '2027-04-05'
    ),
    '2027-03-25 must transfer Annunciation to 2027-04-05'
  );
  const apr5_2027 = resolveDay('2027-04-05', { branchCode: 'CM' });
  assert.equal(apr5_2027.primaryCelebration.slug, 'annunciation');
  assert.equal(apr5_2027.transferredFromISO, '2027-03-25');

  // 6. 2029-03-25 -> 2029-04-09: Annunciation falls on Palm Sunday 2029 (Easter Apr 1) -> transferred to Mon Apr 9
  const mar25_2029 = resolveDay('2029-03-25', { branchCode: 'CM' });
  assert.notEqual(mar25_2029.primaryCelebration.slug, 'annunciation');
  assert.ok(
    mar25_2029.transferredOutCelebrations?.some(
      (t) => t.slug === 'annunciation' && t.observedDateISO === '2029-04-09'
    ),
    '2029-03-25 must transfer Annunciation to 2029-04-09'
  );
  const apr9_2029 = resolveDay('2029-04-09', { branchCode: 'CM' });
  assert.equal(apr9_2029.primaryCelebration.slug, 'annunciation');
  assert.equal(apr9_2029.transferredFromISO, '2029-03-25');

  // 7. 2027-02-22 (Monday Week 2 of Lent): Chair of St. Peter (FEAST, WHITE) outranks Lent Weekday
  const feb22_2027 = resolveDay('2027-02-22', { branchCode: 'CM' });
  assert.equal(feb22_2027.season, 'LENT');
  assert.equal(feb22_2027.primaryCelebration.slug, 'chair-of-st-peter');
  assert.equal(feb22_2027.primaryCelebration.rankCode, 'FEAST');
  assert.equal(feb22_2027.primaryCelebration.color, 'WHITE');

  // 8. 2026-12-28 (Monday within Christmas Octave): Holy Innocents (FEAST, RED)
  const dec28_2026 = resolveDay('2026-12-28', { branchCode: 'CM' });
  assert.equal(dec28_2026.season, 'CHRISTMAS');
  assert.equal(dec28_2026.primaryCelebration.slug, 'holy-innocents');
  assert.equal(dec28_2026.primaryCelebration.rankCode, 'FEAST');
  assert.equal(dec28_2026.primaryCelebration.color, 'RED');
});

test('Psalter Week (I–IV) transitions across Christmas, Epiphany, Ordinary Time, Ash Wednesday, Lent 1, and Paschal Triduum', () => {
  // Dec 28 (Monday after Holy Family Sun Dec 27) -> W1
  assert.equal(computeSeasonalContext('2026-12-28').psalterWeek, 1);
  // Jan 8 (Friday after Epiphany Sun Jan 3) -> W2
  assert.equal(computeSeasonalContext('2027-01-08').psalterWeek, 2);
  // Jan 11 (Monday after Baptism of the Lord Sun Jan 10) -> Ordinary Time Week 1, Psalter W1
  const jan11 = computeSeasonalContext('2027-01-11');
  assert.equal(jan11.season, 'ORDINARY_1');
  assert.equal(jan11.seasonWeek, 1);
  assert.equal(jan11.psalterWeek, 1);

  // Ash Wednesday -> Psalter W4 (verify across 2026 & 2027)
  assert.equal(computeSeasonalContext('2026-02-18').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2027-02-10').psalterWeek, 4);

  // 1st Sunday of Lent -> Psalter W1 (verify across 2026 & 2027)
  assert.equal(computeSeasonalContext('2026-02-22').psalterWeek, 1);
  assert.equal(computeSeasonalContext('2027-02-14').psalterWeek, 1);

  // Paschal Triduum -> Psalter W2 (verify across 2026 & 2027)
  for (const d of ['2026-04-02', '2026-04-03', '2026-04-04', '2027-03-25', '2027-03-26', '2027-03-27']) {
    const ctx = computeSeasonalContext(d);
    assert.equal(ctx.season, 'TRIDUUM', `${d} must be TRIDUUM`);
    assert.equal(ctx.psalterWeek, 2, `${d} Triduum must use Psalter W2`);
  }
});

test('First Hour of the Day toggle (Kinh Sách <-> Kinh Sáng), "Mở lại Thánh vịnh giáo đầu", and zero English leakage in VI', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Verify canonical VI toggle labels
    const viLabels = getInvitatoryToggleLabels('vi');
    assert.equal(viLabels.restoreLabel, 'Mở lại Thánh vịnh giáo đầu');
    assert.match(viLabels.skipLabel, /Thu gọn|Bỏ qua/i);

    const day = resolveDay('2026-12-28', { time: '06:30:00', lang: 'vi' });
    const oorRaw = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: 'OFFICE_OF_READINGS',
    });
    const mpRaw = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(oorRaw && mpRaw);

    const ENGLISH_LEAK_RE =
      /\b(?:Lord, open my lips|God, come to my assistance|Glory to the Father|Invitatory|Morning Prayer|Office of Readings)\b/;

    // Mode A: First Hour = MORNING_PRAYER (Kinh Sáng)
    const mpAsFirst = applyFirstHourOfDayToHourItems({
      sections: mpRaw.sections,
      activeHour: 'MORNING_PRAYER',
      firstHourOfDay: 'MORNING_PRAYER',
      selectedPsalmId: '94',
      season: day.season,
      invitatoryAntiphonVi: mpRaw.invitatoryAntiphon,
      hasVietnameseHour: true,
    });
    assert.ok(mpAsFirst.invitatoryPsalmSectionId, 'Morning Prayer as first hour must include Invitatory Psalm');
    const mpFirstVi = flattenVi(mpAsFirst.sections);
    assert.match(mpFirstVi, /Lạy Chúa Trời, xin mở miệng con/);
    assert.doesNotMatch(mpFirstVi, ENGLISH_LEAK_RE, 'VI Morning Prayer as first hour must have zero English leakage');

    const oorAsSecond = applyFirstHourOfDayToHourItems({
      sections: oorRaw.sections,
      activeHour: 'OFFICE_OF_READINGS',
      firstHourOfDay: 'MORNING_PRAYER',
      selectedPsalmId: '94',
      season: day.season,
      invitatoryAntiphonVi: oorRaw.invitatoryAntiphon,
      hasVietnameseHour: true,
    });
    assert.equal(oorAsSecond.invitatoryPsalmSectionId, null, 'OOR when not first hour must hide Invitatory Psalm');
    const oorSecondVi = flattenVi(oorAsSecond.sections);
    assert.match(oorSecondVi, /Lạy Chúa Trời, xin tới giúp con/);
    assert.doesNotMatch(oorSecondVi, /Lạy Chúa Trời, xin mở miệng con/);
    assert.doesNotMatch(oorSecondVi, ENGLISH_LEAK_RE, 'VI OOR as non-first hour must have zero English leakage');

    // Mode B: First Hour = OFFICE_OF_READINGS (Kinh Sách)
    const oorAsFirst = applyFirstHourOfDayToHourItems({
      sections: oorRaw.sections,
      activeHour: 'OFFICE_OF_READINGS',
      firstHourOfDay: 'OFFICE_OF_READINGS',
      selectedPsalmId: '94',
      season: day.season,
      invitatoryAntiphonVi: oorRaw.invitatoryAntiphon,
      hasVietnameseHour: true,
    });
    assert.ok(oorAsFirst.invitatoryPsalmSectionId, 'OOR as first hour must include Invitatory Psalm');
    const oorFirstVi = flattenVi(oorAsFirst.sections);
    assert.match(oorFirstVi, /Lạy Chúa Trời, xin mở miệng con/);
    assert.doesNotMatch(oorFirstVi, ENGLISH_LEAK_RE, 'VI OOR as first hour must have zero English leakage');

    const mpAsSecond = applyFirstHourOfDayToHourItems({
      sections: mpRaw.sections,
      activeHour: 'MORNING_PRAYER',
      firstHourOfDay: 'OFFICE_OF_READINGS',
      selectedPsalmId: '94',
      season: day.season,
      invitatoryAntiphonVi: mpRaw.invitatoryAntiphon,
      hasVietnameseHour: true,
    });
    assert.equal(mpAsSecond.invitatoryPsalmSectionId, null, 'Morning Prayer when not first hour must hide Invitatory Psalm');
    const mpSecondVi = flattenVi(mpAsSecond.sections);
    assert.match(mpSecondVi, /Lạy Chúa Trời, xin tới giúp con/);
    assert.doesNotMatch(mpSecondVi, /Lạy Chúa Trời, xin mở miệng con/);
    assert.doesNotMatch(mpSecondVi, ENGLISH_LEAK_RE, 'VI Morning Prayer as non-first hour must have zero English leakage');
  } finally {
    restore();
  }
});

test('Safety Guardrails — Schema version constants remain strictly unchanged', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});
