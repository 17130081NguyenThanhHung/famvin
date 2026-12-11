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
