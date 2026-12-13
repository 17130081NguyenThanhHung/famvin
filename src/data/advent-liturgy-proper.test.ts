import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ADVENT_PROPER_BY_KEY,
  composeAdventHourWithPsalter,
  getAdventDayKey,
  getAdventOAntiphonForDate,
  type AdventDayKey,
} from './advent-liturgy-proper';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { resolveVerbatimPdfHourSections } from '../lib/kpv-book-loader';

test('getAdventDayKey distinguishes Weeks I–III weekdays, Sundays I–IV, and Dec 17–24 accurately', () => {
  // Week I of Advent 2026 (Nov 29 – Dec 5)
  assert.equal(
    getAdventDayKey({ seasonWeek: 1, month: 11, day: 29, dayOfWeek: 0 }),
    'advent_week_1_sunday'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 1, month: 12, day: 4, dayOfWeek: 5 }),
    'advent_week_1_friday'
  );

  // Week II of Advent 2026 (Dec 6 – Dec 12) — Dec 11 is Friday Week II
  assert.equal(
    getAdventDayKey({ seasonWeek: 2, month: 12, day: 6, dayOfWeek: 0 }),
    'advent_week_2_sunday'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 2, month: 12, day: 11, dayOfWeek: 5 }),
    'advent_week_2_friday'
  );

  // Week III of Advent 2026 (Dec 13 – Dec 16)
  assert.equal(
    getAdventDayKey({ seasonWeek: 3, month: 12, day: 13, dayOfWeek: 0 }),
    'advent_week_3_sunday'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 3, month: 12, day: 16, dayOfWeek: 3 }),
    'advent_week_3_wednesday'
  );

  // Late Advent Dec 17–24 (fixed date keys on weekdays, Sunday IV on Dec 20, 2026)
  assert.equal(
    getAdventDayKey({ seasonWeek: 3, month: 12, day: 17, dayOfWeek: 4 }),
    'advent_12_17'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 3, month: 12, day: 18, dayOfWeek: 5 }),
    'advent_12_18'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 4, month: 12, day: 20, dayOfWeek: 0 }),
    'advent_week_4_sunday'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 4, month: 12, day: 21, dayOfWeek: 1 }),
    'advent_12_21'
  );
  assert.equal(
    getAdventDayKey({ seasonWeek: 4, month: 12, day: 24, dayOfWeek: 4 }),
    'advent_12_24'
  );
});

test('all 30 Advent day records are complete and Weeks I, II, III weekdays never collide', () => {
  const keys = Object.keys(ADVENT_PROPER_BY_KEY) as AdventDayKey[];
  assert.equal(keys.length, 30);

  for (const key of keys) {
    const rec = ADVENT_PROPER_BY_KEY[key];
    assert.ok(rec.invitatoryAntiphon.trim().length > 15, `${key} missing invitatory`);
    assert.ok(rec.morning.shortReading.text.trim().length > 20, `${key} missing morning reading`);
    assert.ok(rec.morning.benedictusAntiphon.trim().length > 15, `${key} missing Benedictus`);
    assert.ok(rec.morning.intercessions.intentions.length >= 4, `${key} missing morning intercessions`);
    assert.ok(rec.evening.shortReading.text.trim().length > 20, `${key} missing evening reading`);
    assert.ok(rec.evening.magnificatAntiphon.trim().length > 15, `${key} missing Magnificat`);
    assert.ok(rec.evening.intercessions.intentions.length >= 4, `${key} missing evening intercessions`);
    assert.ok(rec.midday.terce.reading.text.trim().length > 20, `${key} missing Terce reading`);
    assert.ok(rec.midday.sext.reading.text.trim().length > 20, `${key} missing Sext reading`);
    assert.ok(rec.midday.none.reading.text.trim().length > 20, `${key} missing None reading`);
    assert.ok(rec.collect.trim().length > 50, `${key} missing Collect`);
  }

  // Every weekday Mon–Sat must have distinct Benedictus & Collect across Week I, Week II, and Week III
  for (const dow of ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const) {
    const w1 = ADVENT_PROPER_BY_KEY[`advent_week_1_${dow}` as AdventDayKey];
    const w2 = ADVENT_PROPER_BY_KEY[`advent_week_2_${dow}` as AdventDayKey];
    const w3 = ADVENT_PROPER_BY_KEY[`advent_week_3_${dow}` as AdventDayKey];

    assert.notEqual(w1.morning.benedictusAntiphon, w2.morning.benedictusAntiphon, `${dow} W1 vs W2 Benedictus must differ`);
    assert.notEqual(w2.morning.benedictusAntiphon, w3.morning.benedictusAntiphon, `${dow} W2 vs W3 Benedictus must differ`);
    assert.notEqual(w1.morning.benedictusAntiphon, w3.morning.benedictusAntiphon, `${dow} W1 vs W3 Benedictus must differ`);

    assert.notEqual(w1.collect, w2.collect, `${dow} W1 vs W2 Collect must differ`);
    assert.notEqual(w2.collect, w3.collect, `${dow} W2 vs W3 Collect must differ`);
    assert.notEqual(w1.collect, w3.collect, `${dow} W1 vs W3 Collect must differ`);
  }

  // All 7 Great O-Antiphons on Dec 17–23 must be distinct and authentic
  const oAntiphons = [17, 18, 19, 20, 21, 22, 23].map((d) => getAdventOAntiphonForDate(12, d));
  assert.equal(new Set(oAntiphons).size, 7);
  assert.match(oAntiphons[0] ?? '', /Ngôi Lời khôn ngoan thượng trí/i);
  assert.match(oAntiphons[1] ?? '', /Thủ Lãnh nhà Ít-ra-en/i);
  assert.match(oAntiphons[2] ?? '', /mầm non từ gốc tổ Gie-sê/i);
  assert.match(oAntiphons[3] ?? '', /chìa khóa Đa-vít/i);
  assert.match(oAntiphons[4] ?? '', /vầng đông xuất hiện/i);
  assert.match(oAntiphons[5] ?? '', /Vua muôn dân/i);
  assert.match(oAntiphons[6] ?? '', /Em-ma-nu-en/i);
});

test('Friday Week II of Advent (2026-12-11) renders exact HĐGMVN Benedictus antiphon, Collect, and Psalter Week II Friday psalms', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    const cleanUrl = String(url).replace(/^\//, '');
    const fullPath = path.resolve(process.cwd(), 'public', cleanUrl);
    if (!fs.existsSync(fullPath)) {
      return { ok: false, status: 404, json: async () => null } as Response;
    }
    const data = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    return { ok: true, status: 200, json: async () => data } as Response;
  }) as typeof fetch;

  try {
    const resolveHour = async (dateISO: string, time: string, activeHour: Parameters<typeof resolveVerbatimPdfHourSections>[0]['activeHour']) => {
      const day = resolveLiturgicalDay({
        instant: new Date(`${dateISO}T${time}:00+07:00`),
        ianaTimezone: 'Asia/Ho_Chi_Minh',
        branchCode: 'CM',
        celebrations: [],
        branchOverrides: [],
        ranks: {},
        languageCode: 'vi',
      });
      const res = await resolveVerbatimPdfHourSections({
        resolvedDay: day,
        activeHour,
        isSeasonalOption: true,
      });
      assert.ok(res, `Expected resolved hour for ${dateISO} ${activeHour}`);
      return res;
    };

    // 1. 2026-12-11 (Friday Week II of Advent — Morning Prayer)
    const dec11Morning = await resolveHour('2026-12-11', '08:00', 'MORNING_PRAYER');
    const dec11Text = dec11Morning.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');

    assert.ok(
      dec11Text.includes(
        'Hãy nói với những người bạc nhược: Can đảm lên, Chúa là Thiên Chúa của anh em đây rồi, chính Người sẽ ngự đến.'
      ),
      'Dec 11 Morning Prayer must display Week II Friday Benedictus antiphon'
    );
    assert.ok(
      dec11Text.includes(
        'Lạy Thiên Chúa toàn năng, xin làm cho dân Chúa biết kiên trì tỉnh thức mà đợi chờ Con Một Chúa quang lâm.'
      ),
      'Dec 11 Morning Prayer must display Week II Friday Collect'
    );
    assert.equal(
      dec11Text.includes('Này Thiên Chúa làm người, thuộc hoàng tộc Đa-vít'),
      false,
      'Dec 11 must NEVER show Week I Friday Benedictus antiphon'
    );
    assert.equal(
      dec11Text.includes('Lạy Chúa Giê-su, xin biểu dương uy quyền và ngự đến'),
      false,
      'Dec 11 must NEVER show Week I Friday Collect'
    );
    // Must inherit Psalter Week II Friday psalms (Tv 50, Tc Kb 3, Tv 147)
    assert.ok(
      dec11Morning.sections.some((s) => /Tv\s*50/i.test(s.titleByLang.vi)),
      'Dec 11 Morning Prayer must preserve Psalter Week II Friday Tv 50'
    );
    assert.ok(
      dec11Morning.sections.some((s) => /Tc\s+Kb\s*3/i.test(s.titleByLang.vi)),
      'Dec 11 Morning Prayer must preserve Psalter Week II Friday Canticle Kb 3'
    );
    assert.ok(
      dec11Morning.sections.some((s) => /Tv\s*147/i.test(s.titleByLang.vi)),
      'Dec 11 Morning Prayer must preserve Psalter Week II Friday Tv 147'
    );

    // 2. 2026-12-04 (Friday Week I of Advent — Morning Prayer) still shows Week I Friday proper
    const dec04Morning = await resolveHour('2026-12-04', '08:00', 'MORNING_PRAYER');
    const dec04Text = dec04Morning.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.ok(
      dec04Text.includes('Này Thiên Chúa làm người, thuộc hoàng tộc Đa-vít'),
      'Dec 4 Morning Prayer must keep Week I Friday Benedictus antiphon'
    );
    assert.ok(
      dec04Text.includes('Lạy Chúa Giê-su, xin biểu dương uy quyền và ngự đến'),
      'Dec 4 Morning Prayer must keep Week I Friday Collect'
    );

    // 3. 2026-12-17 Evening Prayer II renders O Sapientia + Late Advent Hymn ("Maria, lạy Nữ Trinh diễm phúc")
    const dec17Evening = await resolveHour('2026-12-17', '18:00', 'EVENING_PRAYER_2');
    const dec17Text = dec17Evening.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.ok(dec17Text.includes('Lạy Ngôi Lời khôn ngoan thượng trí'));
    assert.ok(dec17Text.includes('Ma-ri-a, lạy Nữ Trinh diễm phúc'));

    // 4. 2026-12-20 (Sunday IV of Advent) Evening Prayer II uses Sunday IV Collect + Dec 20 O-Antiphon (O Clavis David)
    const dec20Evening = await resolveHour('2026-12-20', '18:00', 'EVENING_PRAYER_2');
    const dec20Text = dec20Evening.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.ok(dec20Text.includes('chìa khóa Đa-vít'), 'Sunday IV Advent Dec 20 EP2 must sing O Clavis David');
    assert.ok(
      dec20Text.includes('Chúa đã dùng lời thiên sứ truyền tin'),
      'Sunday IV Advent Dec 20 EP2 must use Sunday IV Advent Collect'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('composeAdventHourWithPsalter applies calendar evening O-Antiphon on Dec 19 First Vespers of Sunday IV Advent', () => {
  const composed = composeAdventHourWithPsalter({
    psalterSections: [
      { id: 'p1', title: 'Ca vịnh · Tv 112', blocks: [{ type: 'paragraph', text: 'Psalm 112' }] },
    ],
    activeHour: 'EVENING_PRAYER_1',
    dayKey: 'advent_week_4_sunday',
    effectiveMonth: 12,
    effectiveDay: 20,
    calendarMonth: 12,
    calendarDay: 19,
  });
  const antSec = composed.find((s) => s.title === 'Tc Tin Mừng');
  assert.ok(antSec);
  assert.match(antSec.blocks[0]?.text ?? '', /mầm non từ gốc tổ Gie-sê/i);
});

test('Saturday 2026-12-12 First Vespers of Sunday III Advent (Gaudete) & All 4 Advent Sundays First vs Second Vespers', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const relPath = urlStr.replace(/^https?:\/\/[^/]+/, '').replace(/^\//, '');
    const filePath = path.join(process.cwd(), 'public', relPath);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    // 1. Precedence Engine on Saturday 2026-12-12 at 10:00 AM (before 16:30) AND 17:30 PM (after 16:30)
    const satMorning = resolveLiturgicalDay({
      instant: new Date('2026-12-12T10:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    assert.equal(satMorning.hasFirstVespersEve, true, 'Saturday must always set hasFirstVespersEve=true');
    assert.equal(satMorning.isFirstVespersActive, false, 'Before 16:30 isFirstVespersActive stays false');
    assert.equal(satMorning.seasonWeek, 2);
    assert.equal(satMorning.psalterWeek, 2);
    assert.equal(satMorning.firstVespersContext?.localDateISO, '2026-12-13');
    assert.equal(satMorning.firstVespersContext?.seasonWeek, 3);
    assert.equal(satMorning.firstVespersContext?.psalterWeek, 3);
    assert.equal(satMorning.firstVespersContext?.celebration.color, 'ROSE');

    const satEvening = resolveLiturgicalDay({
      instant: new Date('2026-12-12T17:30:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    assert.equal(satEvening.hasFirstVespersEve, true);
    assert.equal(satEvening.isFirstVespersActive, true);
    assert.equal(satEvening.activeHour, 'EVENING_PRAYER_1');
    assert.equal(satEvening.seasonWeek, 3, 'Saturday evening First Vespers must shift seasonWeek to Sunday Week 3');
    assert.equal(satEvening.psalterWeek, 3, 'Saturday evening First Vespers must shift psalterWeek to Week 3');
    assert.equal(satEvening.primaryCelebration.color, 'ROSE');
    assert.equal(satEvening.todayOwnContext?.seasonWeek, 2);
    assert.equal(satEvening.todayOwnContext?.psalterWeek, 2);

    // 2. Both 10:00 AM (manual click) and 17:30 PM (auto) EVENING_PRAYER_1 on 2026-12-12 produce exact Gaudete First Vespers
    for (const dayObj of [satMorning, satEvening]) {
      const ep1 = await resolveVerbatimPdfHourSections({
        resolvedDay: dayObj,
        activeHour: 'EVENING_PRAYER_1',
        isSeasonalOption: true,
      });
      assert.ok(ep1, 'Expected First Vespers sections for 2026-12-12');
      const titles = ep1.sections.map((s) => s.titleByLang.vi);
      const fullText = ep1.sections
        .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
        .join('\n');

      // Exact Psalter Week III First Vespers psalms (NOT Tv 109 / Tv 110 / Tc Kh 19!)
      assert.ok(titles.some((t) => /Tv\s*112\s*\(113\)/i.test(t)), `Expected Tv 112 (113), got: ${titles.join(', ')}`);
      assert.ok(titles.some((t) => /Tv\s*115\s*\(116B\)/i.test(t)), `Expected Tv 115 (116B), got: ${titles.join(', ')}`);
      assert.ok(titles.some((t) => /Tc\s*Pl\s*2,\s*6-11/i.test(t)), `Expected Tc Pl 2, 6-11, got: ${titles.join(', ')}`);
      assert.equal(titles.some((t) => /Tv\s*109/i.test(t)), false, 'First Vespers must NEVER show Second Vespers Tv 109');

      // Exact 3 Advent Sunday III First Vespers psalm antiphons
      assert.ok(fullText.includes('Giê-ru-sa-lem hỡi, nào hớn hở tưng bừng, vì Đấng Cứu Tinh sẽ ngự đến thăm ngươi. Ha-lê-lui-a.'));
      assert.ok(fullText.includes('Ta là Chúa, ngày Ta chiến thắng đã gần kề, chẳng còn xa nữa đâu. Này Ta đến cứu độ, chứ không trì hoãn.'));
      assert.ok(fullText.includes('Muôn lạy Chúa, xin sai Con Chiên là chính Con Một Ngài đến lãnh đạo trần gian. Người sẽ từ Thạch-sơn miền hoang địa, tới ngọn núi Xi-on.'));

      // Exact Short Reading 1 Tx 5, 23-24 (NOT Pl 4, 4-5!)
      assert.ok(
        ep1.sections.some((s) => /1 Tx 5,\s*23-24/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)),
        'First Vespers must read 1 Tx 5, 23-24'
      );
      assert.ok(fullText.includes('Nguyện chính Thiên Chúa là nguồn mạch bình an'));
      assert.equal(fullText.includes('Anh em hãy vui luôn trong niềm vui của Chúa'), false, 'First Vespers must NOT use Second Vespers Pl 4, 4-5');

      // Exact Magnificat Antiphon (NOT Second Vespers "Trước Ta, không có một Thiên Chúa nào hết...")
      assert.ok(fullText.includes('Có một người được Thiên Chúa sai đến tên là Gio-an. Ông đến để làm chứng về ánh sáng.'));
      assert.equal(fullText.includes('Trước Ta, không có một Thiên Chúa nào hết'), false);

      // Exact First Vespers Intercessions
      assert.ok(fullText.includes('Chúa Ki-tô đem lại niềm vui đầy tràn cho những ai mong đợi Người.'));
      assert.ok(fullText.includes('Lạy Chúa Giê-su, xin ngự đến và đừng trì hoãn.'));
    }

    // 3. Clicking Morning Prayer on Saturday evening (17:30) stays on Saturday Week II (NOT Sunday Week III!)
    const satEveningMp = await resolveVerbatimPdfHourSections({
      resolvedDay: satEvening,
      activeHour: 'MORNING_PRAYER',
      isSeasonalOption: true,
    });
    assert.ok(satEveningMp);
    const satMpText = satEveningMp.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.ok(
      satMpText.includes('Giê-ru-sa-lem hỡi, hãy ngước mắt nhìn xem quyền năng Đức Vua'),
      'Clicking Morning Prayer on Saturday evening must still load Saturday Week II Benedictus antiphon'
    );

    // 4. Sunday 2026-12-13 Evening Prayer II uses Second Vespers (Tv 109, Tv 110, Tc Kh 19, Pl 4, 4-5, Year B Magnificat)
    const sunEvening = resolveLiturgicalDay({
      instant: new Date('2026-12-13T17:30:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    assert.equal(sunEvening.hasFirstVespersEve, false);
    const sunEp2 = await resolveVerbatimPdfHourSections({
      resolvedDay: sunEvening,
      activeHour: 'EVENING_PRAYER_2',
      isSeasonalOption: true,
    });
    assert.ok(sunEp2);
    const sunEp2Titles = sunEp2.sections.map((s) => s.titleByLang.vi);
    const sunEp2Text = sunEp2.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');
    assert.ok(sunEp2Titles.some((t) => /Tv\s*109/i.test(t)));
    assert.ok(sunEp2Titles.some((t) => /Tv\s*110/i.test(t)));
    assert.ok(sunEp2.sections.some((s) => /Pl 4,\s*4-5/i.test(`${s.titleByLang.vi} ${s.citation ?? ''}`)));
    assert.ok(sunEp2Text.includes('Phần tôi, tôi làm phép rửa bằng nước. Nhưng có một Đấng đang ở giữa các ông mà các ông không biết, Người sẽ đến sau tôi.'));
    assert.ok(sunEp2Text.includes('Này Chúa sẽ ngự đến, để ngồi chung với hàng thủ lãnh'));

    // 5. All 4 Advent Saturdays (Weeks I, II, III, IV) resolve their exact Psalter First Vespers psalms & 1 Tx 5, 23-24
    const adventSaturdays: Array<{ dateISO: string; psalm1Re: RegExp; psalm2Re: RegExp }> = [
      { dateISO: '2026-11-28', psalm1Re: /Tv\s*140/i, psalm2Re: /Tv\s*141/i },
      { dateISO: '2026-12-05', psalm1Re: /Tv\s*118/i, psalm2Re: /Tv\s*15/i },
      { dateISO: '2026-12-12', psalm1Re: /Tv\s*112/i, psalm2Re: /Tv\s*115/i },
      { dateISO: '2026-12-19', psalm1Re: /Tv\s*121/i, psalm2Re: /Tv\s*129/i },
    ];
    for (const sat of adventSaturdays) {
      const d = resolveLiturgicalDay({
        instant: new Date(`${sat.dateISO}T17:30:00+07:00`),
        ianaTimezone: 'Asia/Ho_Chi_Minh',
        branchCode: 'CM',
        celebrations: [],
        branchOverrides: [],
        ranks: {},
        languageCode: 'vi',
      });
      const res = await resolveVerbatimPdfHourSections({
        resolvedDay: d,
        activeHour: 'EVENING_PRAYER_1',
        isSeasonalOption: true,
      });
      assert.ok(res, `Expected First Vespers for ${sat.dateISO}`);
      const tList = res.sections.map((s) => `${s.titleByLang.vi} ${s.citation ?? ''}`);
      assert.ok(tList.some((t) => sat.psalm1Re.test(t)), `${sat.dateISO} missing psalm 1 (${sat.psalm1Re}): ${tList.join(', ')}`);
      assert.ok(tList.some((t) => sat.psalm2Re.test(t)), `${sat.dateISO} missing psalm 2 (${sat.psalm2Re}): ${tList.join(', ')}`);
      assert.ok(tList.some((t) => /Pl\s*2/i.test(t)), `${sat.dateISO} missing Tc Pl 2, 6-11`);
      assert.ok(tList.some((t) => /1 Tx 5,\s*23-24/i.test(t)), `${sat.dateISO} missing 1 Tx 5, 23-24`);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Decoupled Psalmody & Antiphons: All 4 Advent Sundays Morning Prayer (incl. 2026-12-13 Sunday III) & Dec 17–24 Morning/Evening', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const relPath = urlStr.replace(/^https?:\/\/[^/]+/, '').replace(/^\//, '');
    const filePath = path.join(process.cwd(), 'public', relPath);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  const resolveHour = async (
    dateISO: string,
    timeHHMM: string,
    hour: 'MORNING_PRAYER' | 'EVENING_PRAYER_2'
  ) => {
    const day = resolveLiturgicalDay({
      instant: new Date(`${dateISO}T${timeHHMM}:00+07:00`),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    const res = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: hour,
      isSeasonalOption: true,
    });
    assert.ok(res, `Expected sections for ${dateISO} ${hour}`);
    return res;
  };

  try {
    // 1. Sunday III of Advent (2026-12-13) Morning Prayer — exact user-verified bug fix!
    const sun3Mp = await resolveHour('2026-12-13', '06:30', 'MORNING_PRAYER');
    const sun3Text = sun3Mp.sections
      .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
      .join('\n');

    const tv92Sec = sun3Mp.sections.find((s) => /Tv\s*92/i.test(s.titleByLang.vi));
    const dn3Sec = sun3Mp.sections.find((s) => /Tc\s*Đn\s*3/i.test(s.titleByLang.vi));
    const tv148Sec = sun3Mp.sections.find((s) => /Tv\s*148/i.test(s.titleByLang.vi));
    assert.ok(tv92Sec, 'Sunday III Advent Morning Prayer must keep Psalter Week III Tv 92 (93)');
    assert.ok(dn3Sec, 'Sunday III Advent Morning Prayer must keep Psalter Week III Tc Đn 3');
    assert.ok(tv148Sec, 'Sunday III Advent Morning Prayer must keep Psalter Week III Tv 148');

    assert.ok(
      tv92Sec.blocksByLang.vi.some((b) => b.type === 'verse'),
      'Tv 92 (93) must keep full psalm verses'
    );
    const tv92Ants = tv92Sec.blocksByLang.vi.filter((b) => b.type === 'antiphon');
    const dn3Ants = dn3Sec.blocksByLang.vi.filter((b) => b.type === 'antiphon');
    const tv148Ants = tv148Sec.blocksByLang.vi.filter((b) => b.type === 'antiphon');

    assert.equal(tv92Ants.length, 1, 'Tv 92 (93) must have exactly 1 antiphon block');
    assert.equal(
      tv92Ants[0].text,
      'Chúa sẽ đến và không trì hoãn, sẽ phơi bày ra ánh sáng những gì bí ẩn nơi tối tăm, và thiên hạ sẽ thấy Chúa tỏ tường. Ha-lê-lui-a.',
      'Sunday III Advent Morning Prayer Tv 92 (93) must display exact ĐC 1'
    );
    assert.equal(dn3Ants.length, 1, 'Tc Đn 3 must have exactly 1 antiphon block');
    assert.equal(
      dn3Ants[0].text,
      'Các núi đồi, chúng con sẽ bạt xuống, đường quanh co, sẽ uốn thật ngay, nơi lồi lõm sẽ san cho bằng. Lạy Chúa, kính xin Ngài ngự đến và đừng trì hoãn nữa. Ha-lê-lui-a.',
      'Sunday III Advent Morning Prayer Tc Đn 3 must display exact ĐC 2 (NOT Week II)'
    );
    assert.equal(tv148Ants.length, 1, 'Tv 148 must have exactly 1 antiphon block');
    assert.equal(
      tv148Ants[0].text,
      'Này Ta sẽ cứu độ Xi-on, và Giê-ru-sa-lem sẽ làm danh thánh Ta rạng rỡ. Ha-lê-lui-a.',
      'Sunday III Advent Morning Prayer Tv 148 must display exact ĐC 3 (NOT Week II)'
    );
    assert.equal(
      sun3Text.includes('Chúa oai hùng ngự trị chốn cao xanh. Halêluia.'),
      false,
      'Ordinary Time Psalter antiphon MUST NEVER appear on Sunday III Advent Morning Prayer'
    );
    assert.equal(
      sun3Text.includes('Giê-ru-sa-lem hỡi, hãy vui mừng hớn hở'),
      false,
      'Sunday II Advent ĐC 2 MUST NEVER appear on Sunday III Advent Morning Prayer'
    );
    assert.equal(
      sun3Text.includes('Ta sẽ đặt ơn cứu độ tại Xi-on, và ban vinh quang Ta cho Ít-ra-en'),
      false,
      'Sunday II Advent ĐC 3 MUST NEVER appear on Sunday III Advent Morning Prayer'
    );

    // 2. Sundays I, II, IV of Advent Morning Prayer — all 3 proper Advent antiphons present
    const otherSundays: Array<{ dateISO: string; expectedAnts: [string, string, string] }> = [
      {
        dateISO: '2026-11-29',
        expectedAnts: [
          'Trong ngày đó, núi đồi sẽ tuôn tràn rượu ngọt, non cao sẽ chảy sữa tuôn mật. Ha-lê-lui-a.',
          'Hỡi núi Xi-on, hãy trỗi dậy, hãy vui mừng hoan hỉ, vì Đức Chúa, Thiên Chúa của ngươi, sắp ngự đến. Ha-lê-lui-a.',
          'Này Đức Vua Cao Cả sẽ ngự đến với uy quyền dũng mãnh để cứu độ muôn dân. Ha-lê-lui-a.',
        ],
      },
      {
        dateISO: '2026-12-06',
        expectedAnts: [
          'Này Chúa sẽ ngự đến trên đám mây trời, với quyền năng lớn lao. Ha-lê-lui-a.',
          'Giê-ru-sa-lem hỡi, hãy vui mừng hớn hở, vì Đấng Cứu Độ sắp đến thăm ngươi. Ha-lê-lui-a.',
          'Ta sẽ đặt ơn cứu độ tại Xi-on, và ban vinh quang Ta cho Ít-ra-en. Ha-lê-lui-a.',
        ],
      },
      {
        dateISO: '2026-12-20',
        expectedAnts: [
          'Hãy thổi tù và tại Xi-on, vì ngày của Chúa đã gần kề; này Người đến để cứu độ chúng ta. Ha-lê-lui-a.',
          'Này Đấng muôn dân mong đợi sẽ ngự đến, và đền thờ Chúa sẽ tràn đầy vinh quang. Ha-lê-lui-a.',
          'Những con đường quanh co sẽ được uốn thẳng, và những lối gồ ghề sẽ được san bằng; lạy Chúa, xin ngự đến và đừng trì hoãn. Ha-lê-lui-a.',
        ],
      },
    ];
    for (const sun of otherSundays) {
      const mp = await resolveHour(sun.dateISO, '06:30', 'MORNING_PRAYER');
      const full = mp.sections
        .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
        .join('\n');
      for (const expected of sun.expectedAnts) {
        assert.ok(full.includes(expected), `${sun.dateISO} Morning Prayer missing antiphon: "${expected}"`);
      }
    }

    // 3. All 8 Late Advent weekdays Dec 17–24 (skipping 2026-12-20 which is Sunday IV, tested above)
    // verify Morning & Evening Prayer proper psalm antiphons overlay cleanly onto Psalter bodies
    const lateAdventSamples: Array<{
      dateISO: string;
      morningAnt1: string;
      eveningAnt1: string;
    }> = [
      {
        dateISO: '2026-12-17',
        morningAnt1: 'Này Chúa sắp ngự đến, Người cầm đầu mọi vương đế trần gian',
        eveningAnt1: 'Này Chúa sắp ngự đến, Người cầm đầu mọi vương đế trần gian',
      },
      {
        dateISO: '2026-12-18',
        morningAnt1: 'Chúa sẽ nghiêng trời ngự xuống để cứu độ dân Người',
        eveningAnt1: 'Chúa sẽ nghiêng trời ngự xuống để cứu độ dân Người',
      },
      {
        dateISO: '2026-12-19',
        morningAnt1: 'Chúa toàn năng sẽ từ Xi-on ngự đến mà cứu độ dân Người',
        eveningAnt1: 'Chúa toàn năng sẽ từ Xi-on ngự đến mà cứu độ dân Người',
      },
      {
        dateISO: '2026-12-21',
        morningAnt1: 'Đấng nắm quyền thống trị sẽ từ Xi-on ngự đến',
        eveningAnt1: 'Đấng nắm quyền thống trị sẽ từ Xi-on ngự đến',
      },
      {
        dateISO: '2026-12-22',
        morningAnt1: 'Chúa ngự giá từ đỉnh Li-băng',
        eveningAnt1: 'Chúa ngự giá từ đỉnh Li-băng',
      },
      {
        dateISO: '2026-12-23',
        morningAnt1: 'Hãy nổi hiệu tù và tại Xi-on',
        eveningAnt1: 'Hãy nhìn xem Đấng giáng trần cứu nhân độ thế',
      },
      {
        dateISO: '2026-12-24',
        morningAnt1: 'Hỡi Bê-lem, thuộc miền đất Giu-đa',
        eveningAnt1: 'Hỡi Bê-lem, thuộc miền đất Giu-đa',
      },
    ];
    for (const item of lateAdventSamples) {
      const mp = await resolveHour(item.dateISO, '06:30', 'MORNING_PRAYER');
      const mpText = mp.sections
        .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
        .join('\n');
      assert.ok(mpText.includes(item.morningAnt1), `${item.dateISO} Morning Prayer missing proper ĐC 1`);

      // Skip EP2 check on Saturday 2026-12-19 (evening is First Vespers of Sunday IV) and 2026-12-24 (Christmas Vigil)
      if (item.dateISO !== '2026-12-19' && item.dateISO !== '2026-12-24') {
        const ep = await resolveHour(item.dateISO, '17:30', 'EVENING_PRAYER_2');
        const epText = ep.sections
          .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
          .join('\n');
        assert.ok(epText.includes(item.eveningAnt1), `${item.dateISO} Evening Prayer missing proper ĐC 1`);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('All 4 Advent Sundays Benedictus (Morning Prayer) & Magnificat (Evening Prayer II) match exact HĐGMVN texts with zero Week II/III swap', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const relPath = urlStr.replace(/^https?:\/\/[^/]+/, '').replace(/^\//, '');
    const filePath = path.join(process.cwd(), 'public', relPath);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  const resolveHour = async (
    dateISO: string,
    timeHHMM: string,
    hour: 'MORNING_PRAYER' | 'EVENING_PRAYER_2'
  ) => {
    const day = resolveLiturgicalDay({
      instant: new Date(`${dateISO}T${timeHHMM}:00+07:00`),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    const res = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: hour,
      isSeasonalOption: true,
    });
    assert.ok(res, `Expected sections for ${dateISO} ${hour}`);
    return res;
  };

  try {
    const sundayExpectations: Array<{
      dateISO: string;
      label: string;
      expectedBenedictus: string;
      forbiddenBenedictus?: string;
      expectedMagnificat: string;
    }> = [
      {
        dateISO: '2026-11-29',
        label: 'Sunday I Advent (Year B)',
        expectedBenedictus:
          'Anh em phải canh thức vì anh em không biết khi nào chủ nhà đến, khi chập tối hay lúc nửa đêm, lúc gà gáy hay khi tảng sáng.',
        expectedMagnificat:
          'Thưa bà Ma-ri-a, xin đừng sợ, vì Bà đẹp lòng Thiên Chúa, này Bà sẽ thụ thai và sinh hạ một con trai. Ha-lê-lui-a.',
      },
      {
        dateISO: '2026-12-06',
        label: 'Sunday II Advent (Year B)',
        expectedBenedictus:
          'Ông Gio-an xuất hiện trong hoang địa vừa làm phép rửa vừa rao giảng. Ông kêu gọi người ta chịu phép rửa tỏ lòng sám hối hầu được ơn tha tội.',
        forbiddenBenedictus: 'Tôi là tiếng người kêu trong hoang địa',
        expectedMagnificat:
          'Ông Gio-an loan báo rằng: Đấng đến sau tôi thì quyền thế hơn tôi. Tôi không đáng cúi xuống cởi dây dép cho Người.',
      },
      {
        dateISO: '2026-12-13',
        label: 'Sunday III Advent (Gaudete, Year B)',
        expectedBenedictus:
          'Ông Gio-an nói rằng: "Tôi là tiếng người kêu trong hoang địa, hãy san phẳng đường lối để Chúa đi."',
        forbiddenBenedictus: 'Đang ngồi tù, ông Gio-an được nghe biết',
        expectedMagnificat:
          'Phần tôi, tôi làm phép rửa bằng nước. Nhưng có một Đấng đang ở giữa các ông mà các ông không biết, Người sẽ đến sau tôi.',
      },
      {
        dateISO: '2026-12-20',
        label: 'Sunday IV Advent (Year B)',
        expectedBenedictus:
          'Thiên sứ Gáp-ri-ên được Thiên Chúa sai đến gặp một trinh nữ đã đính hôn với ông Giu-se là người trong hoàng tộc Đa-vít. Trinh nữ ấy tên là Ma-ri-a. Ha-lê-lui-a.',
        // Dec 20 uses Great O-Antiphon (O Clavis David) at Evening Prayer II
        expectedMagnificat: 'chìa khóa Đa-vít',
      },
    ];

    for (const item of sundayExpectations) {
      const mp = await resolveHour(item.dateISO, '06:30', 'MORNING_PRAYER');
      const mpText = mp.sections
        .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
        .join('\n');
      assert.ok(
        mpText.includes(item.expectedBenedictus),
        `${item.label} (${item.dateISO}) Morning Prayer missing exact Benedictus antiphon`
      );
      if (item.forbiddenBenedictus) {
        assert.equal(
          mpText.includes(item.forbiddenBenedictus),
          false,
          `${item.label} (${item.dateISO}) Morning Prayer must NOT leak "${item.forbiddenBenedictus}"`
        );
      }

      const ep2 = await resolveHour(item.dateISO, '17:30', 'EVENING_PRAYER_2');
      const ep2Text = ep2.sections
        .flatMap((s) => s.blocksByLang.vi.map((b) => b.text ?? b.lines?.join(' ') ?? ''))
        .join('\n');
      assert.ok(
        ep2Text.includes(item.expectedMagnificat),
        `${item.label} (${item.dateISO}) Evening Prayer II missing exact Magnificat antiphon`
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});


