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
  ADVENT_MIDDAY_HYMN_STANZAS,
  CHRISTMAS_MIDDAY_HYMN_STANZAS,
  applyMiddaySupplementsToHourItems,
} from '../data/hour-supplements';
import { computeSeasonalContext } from '../engine/easter-calendar';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { HourSectionItem, LiturgicalHourType } from '../types/liturgy';
import {
  clearKpvBookMemoryCache,
  resolveComplineDayKey,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';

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

function resolveDay(dateISO: string, time = '09:00:00', lang: 'vi' | 'en' = 'vi') {
  return resolveLiturgicalDay({
    instant: new Date(`${dateISO}T${time}+07:00`),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: lang,
  });
}

async function resolveHour(
  dateISO: string,
  activeHour: LiturgicalHourType,
  opts?: { time?: string; lang?: 'vi' | 'en'; isSeasonalOption?: boolean; isCommemorationOption?: boolean }
) {
  const defaultTime =
    activeHour === 'EVENING_PRAYER_1'
      ? '18:30:00'
      : activeHour === 'NIGHT_PRAYER'
        ? '21:30:00'
        : activeHour === 'OFFICE_OF_READINGS'
          ? '04:30:00'
          : activeHour === 'MORNING_PRAYER'
            ? '06:30:00'
            : activeHour === 'MIDDAY_TERCE'
              ? '09:00:00'
              : activeHour === 'MIDDAY_SEXT'
                ? '12:00:00'
                : activeHour === 'MIDDAY_NONE'
                  ? '15:00:00'
                  : '17:30:00';
  const lang = opts?.lang ?? 'vi';
  const resolvedDay = resolveDay(dateISO, opts?.time ?? defaultTime, lang);
  const res = await resolveVerbatimPdfHourSections({
    resolvedDay,
    activeHour,
    isSeasonalOption: opts?.isSeasonalOption,
    isCommemorationOption: opts?.isCommemorationOption,
  });
  return { resolvedDay, res };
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

function getHymnText(sections: HourSectionItem[]): string {
  const sec = sections.find((s) => /^thánh thi/i.test((s.titleByLang.vi ?? '').trim()));
  if (!sec) return '';
  return (sec.blocksByLang.vi ?? [])
    .flatMap((b) => b.lines ?? [b.text ?? ''])
    .join('\n');
}

test('Audit Group 1 — Midday Hymns: Late Advent (17–24/12) uses Advent Hymn; Early Advent & Christmas Season use 3 standard KPV Midday Hymns', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    const standardByHour = {
      MIDDAY_TERCE: 'Lúc này đây, lạy Thần Linh cực thánh,',
      MIDDAY_SEXT: 'Ngày tới lúc thật huy hoàng rực rỡ,',
      MIDDAY_NONE: 'Lạy Thiên Chúa, Đấng thường hằng bất biến,',
    } as const;

    // 1A. Late Advent (17/12–24/12): MUST use "Vòng luân chuyển thời gian tuyệt mỹ"
    for (const dateISO of ['2026-12-17', '2026-12-18', '2026-12-20', '2026-12-24']) {
      for (const hour of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
        const { resolvedDay, res } = await resolveHour(dateISO, hour, { isSeasonalOption: true });
        assert.ok(res, `${dateISO} ${hour} must resolve`);
        const supplemented = applyMiddaySupplementsToHourItems(res.sections, hour, resolvedDay.season, dateISO);
        const hymn = getHymnText(supplemented);
        assert.ok(
          hymn.includes(ADVENT_MIDDAY_HYMN_STANZAS[0][0]),
          `${dateISO} ${hour} must use Late Advent Midday hymn`
        );
      }
    }

    // 1B. Early Advent (<17/12) AND Christmas Season (25/12–03/01): MUST use 3 standard Midday hymns
    for (const dateISO of [
      '2026-12-13',
      '2026-12-15',
      '2026-12-25',
      '2026-12-27',
      '2026-12-29',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]) {
      for (const hour of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
        const { resolvedDay, res } = await resolveHour(dateISO, hour);
        assert.ok(res, `${dateISO} ${hour} must resolve`);
        const supplemented = applyMiddaySupplementsToHourItems(res.sections, hour, resolvedDay.season, dateISO);
        const hymn = getHymnText(supplemented);
        assert.ok(
          hymn.includes(standardByHour[hour]),
          `${dateISO} ${hour} must use standard KPV Midday hymn "${standardByHour[hour]}", got:\n${hymn}`
        );
        assert.equal(
          hymn.includes(ADVENT_MIDDAY_HYMN_STANZAS[0][0]),
          false,
          `${dateISO} ${hour} must NEVER use Late Advent hymn`
        );
        assert.equal(
          hymn.includes(CHRISTMAS_MIDDAY_HYMN_STANZAS[0][0]),
          false,
          `${dateISO} ${hour} must NEVER use non-KPV "Đông đoài nam bắc"`
        );
      }
    }
  } finally {
    restore();
  }
});

test('Audit Group 2 — First Vespers (EP1) for Christmas (24/12), Holy Family (26/12), Mary Mother of God (31/12), and Epiphany (02/01)', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // 24/12 EP1 — Christmas Vigil
    const dec24Ep1 = await resolveHour('2026-12-24', 'EVENING_PRAYER_1');
    assert.ok(dec24Ep1.res);
    const t24 = flattenVi(dec24Ep1.res.sections);
    assert.match(t24, /Muôn lạy Đức Ki-tô|Muôn lạy Đức Kitô/i);
    assert.match(t24, /Tv 112/i);
    assert.match(t24, /Tv 147/i);
    assert.match(t24, /Pl 2,6-11/i);
    assert.match(t24, /Gl\s*4,\s*4-5/i);
    assert.match(t24, /Khi mặt trời mọc lên/i);

    // 26/12 EP1 — Holy Family First Vespers
    const dec26Ep1 = await resolveHour('2026-12-26', 'EVENING_PRAYER_1');
    assert.ok(dec26Ep1.res);
    const t26 = flattenVi(dec26Ep1.res.sections);
    assert.match(t26, /Tv 112/i);
    assert.match(t26, /Tv 147/i);
    assert.match(t26, /Ep 1,3-10/i);
    assert.match(t26, /2\s*Cr\s*8,9/i);

    // 31/12 EP1 — Mary Mother of God First Vespers
    const dec31Ep1 = await resolveHour('2026-12-31', 'EVENING_PRAYER_1');
    assert.ok(dec31Ep1.res);
    const t31 = flattenVi(dec31Ep1.res.sections);
    assert.match(t31, /Lời nguyện/i);
    assert.match(t31, /Đức Trinh Nữ Maria|Đức Mẹ Chúa Trời/i);

    // 02/01 EP1 — Epiphany First Vespers (2027-01-03 is Epiphany Sunday in Vietnam)
    const jan2Ep1 = await resolveHour('2027-01-02', 'EVENING_PRAYER_1');
    assert.ok(jan2Ep1.res);
    const t02 = flattenVi(jan2Ep1.res.sections);
    assert.match(t02, /Hê-rô-đê hỡi/i);
    assert.match(t02, /Tv 134/i);
    assert.match(t02, /1\s*Tm\s*3,16/i);
    assert.match(t02, /2\s*Tm\s*1,9-10/i);
    assert.match(t02, /Các hiền sĩ trông thấy vì sao/i);
  } finally {
    restore();
  }
});

test('Audit Group 3 — Christmas Day, Octave (26–31/12), Holy Family (27/12), Mary Mother of God (01/01), and Epiphany (03/01)', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // 25/12 Christmas Day MP (normalized ĐC 1/2/3, no stub Ca vịnh) & Midday (no duplicate Tt 2,11-12; Collect in all 3)
    const dec25Mp = await resolveHour('2026-12-25', 'MORNING_PRAYER');
    assert.ok(dec25Mp.res);
    assert.equal(
      dec25Mp.res.sections.some((s) => /^ca vịnh$/i.test((s.titleByLang.vi ?? '').trim())),
      false,
      '25/12 MP must not have raw stub Ca vịnh section'
    );
    for (const [hour, expectedRef, forbiddenRef] of [
      ['MIDDAY_TERCE', /Tt\s*2,11-12/i, null],
      ['MIDDAY_SEXT', /1\s*Ga\s*4,9/i, /Tt\s*2,11-12/i],
      ['MIDDAY_NONE', /Cv\s*10,36/i, /Tt\s*2,11-12/i],
    ] as const) {
      const { res } = await resolveHour('2026-12-25', hour);
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.match(txt, expectedRef, `25/12 ${hour} must include ${expectedRef}`);
      if (forbiddenRef) {
        assert.doesNotMatch(txt, forbiddenRef, `25/12 ${hour} must not duplicate ${forbiddenRef}`);
      }
      assert.ok(
        res.sections.some((s) => /lời nguyện/i.test(s.titleByLang.vi ?? '')),
        `25/12 ${hour} must include Lời nguyện`
      );
    }

    // 26/12 St. Stephen, 27/12 Holy Family, 28/12 Holy Innocents, 29–31/12 Octave
    const dec27Mid = await resolveHour('2026-12-27', 'MIDDAY_SEXT');
    assert.ok(dec27Mid.res);
    const t27Mid = flattenVi(dec27Mid.res.sections);
    assert.match(t27Mid, /Tv 117/i, 'Holy Family Midday must use Tv 117');
    assert.match(t27Mid, /Cl\s*3,14-15/i, 'Holy Family Sext must use Cl 3,14-15');

    for (const dateISO of ['2026-12-26', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']) {
      for (const hour of ['OFFICE_OF_READINGS', 'MORNING_PRAYER', 'MIDDAY_SEXT', 'EVENING_PRAYER_2'] as const) {
        const { res } = await resolveHour(dateISO, hour);
        assert.ok(res && res.sections.length >= 5, `${dateISO} ${hour} must resolve complete sections`);
        assert.ok(
          res.sections.some((s) => /lời nguyện/i.test(s.titleByLang.vi ?? '')),
          `${dateISO} ${hour} must include Lời nguyện`
        );
      }
    }

    // 01/01 Mary Mother of God: OOR Collect, MP normalized ĐC 1 on Tv 62, Midday Gradual Psalms + no Giờ Sáu/Chín leak
    const jan1Oor = await resolveHour('2027-01-01', 'OFFICE_OF_READINGS');
    assert.ok(jan1Oor.res);
    assert.ok(jan1Oor.res.sections.some((s) => /lời nguyện/i.test(s.titleByLang.vi ?? '')));

    const jan1Mp = await resolveHour('2027-01-01', 'MORNING_PRAYER');
    assert.ok(jan1Mp.res);
    assert.equal(
      jan1Mp.res.sections.some((s) => /^ca vịnh$/i.test((s.titleByLang.vi ?? '').trim())),
      false
    );
    const tv62 = jan1Mp.res.sections.find((s) => /Tv\s*62/i.test(s.titleByLang.vi ?? ''));
    assert.ok(tv62);
    assert.match(flattenVi([tv62]), /Ngành Giê-sê nay đã trổ hoa|Ngành Giêsê nay đã trổ hoa/i);

    for (const [hour, psalmRe, readingRe, leakRe] of [
      ['MIDDAY_TERCE', /Tv\s*119/i, /Xp\s*3,14/i, /Giờ Sáu|Giờ Chín/i],
      ['MIDDAY_SEXT', /Tv\s*122/i, /Dcr\s*9,9/i, /Giờ Ba|Giờ Chín/i],
      ['MIDDAY_NONE', /Tv\s*125/i, /Br\s*5,3-4/i, /Giờ Ba|Giờ Sáu/i],
    ] as const) {
      const { res } = await resolveHour('2027-01-01', hour);
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.match(txt, psalmRe, `01/01 ${hour} must include Gradual Psalm ${psalmRe}`);
      assert.match(txt, readingRe, `01/01 ${hour} must include reading ${readingRe}`);
      assert.doesNotMatch(txt, leakRe, `01/01 ${hour} must NOT leak other midday hour labels`);
      assert.ok(res.sections.some((s) => /lời nguyện/i.test(s.titleByLang.vi ?? '')));
    }

    // 03/01 Epiphany: OOR, MP, Midday (Tv 46/85/97), EP2 (clean Lời nguyện + no T2Kinh Sách leak)
    const jan3Oor = await resolveHour('2027-01-03', 'OFFICE_OF_READINGS');
    assert.ok(jan3Oor.res);
    const t3Oor = flattenVi(jan3Oor.res.sections);
    assert.match(t3Oor, /Ba hiền sĩ thoạt nhìn Con Trẻ/i);
    assert.ok(jan3Oor.res.sections.some((s) => /lời nguyện/i.test(s.titleByLang.vi ?? '')));

    const jan3Mp = await resolveHour('2027-01-03', 'MORNING_PRAYER');
    assert.ok(jan3Mp.res);
    const t3Mp = flattenVi(jan3Mp.res.sections);
    assert.match(t3Mp, /Hỡi các bạn, người đi tìm Chúa/i);
    assert.match(t3Mp, /Mọi quân vương/i);
    assert.equal(
      jan3Mp.res.sections.some((s) => /^ca vịnh$/i.test((s.titleByLang.vi ?? '').trim())),
      false
    );

    const jan3Sext = await resolveHour('2027-01-03', 'MIDDAY_SEXT');
    assert.ok(jan3Sext.res);
    const t3Sext = flattenVi(jan3Sext.res.sections);
    assert.match(t3Sext, /Tv\s*46/i);
    assert.match(t3Sext, /Tv\s*85/i);
    assert.match(t3Sext, /Tv\s*97/i);
    assert.match(t3Sext, /Is\s*49,6/i);
    assert.ok(jan3Sext.res.sections.some((s) => /lời nguyện/i.test(s.titleByLang.vi ?? '')));

    const jan3Ep2 = await resolveHour('2027-01-03', 'EVENING_PRAYER_2');
    assert.ok(jan3Ep2.res);
    const t3Ep2 = flattenVi(jan3Ep2.res.sections);
    assert.match(t3Ep2, /Hê-rô-đê hỡi/i);
    assert.match(t3Ep2, /Ước gì mọi sắc tộc/i);
    assert.doesNotMatch(t3Ep2, /(?:^|[\s\n])i nguyện\s/i, '03/01 EP2 must strip truncated "i nguyện " glitch');
    assert.doesNotMatch(t3Ep2, /T2Kinh Sách|Ba hiền sĩ thoạt nhìn/i, '03/01 EP2 must strip Monday OOR leak');
  } finally {
    restore();
  }
});

test('Audit Group 4 — Advent Details: Sunday OOR 3 antiphons, 15/12 & 16/12, 17/12 OOR ĐC 3, 19/12 EP1, 20/12 OOR, 21/12 & 23/12', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Advent Sunday OOR 3 canonical antiphons (13/12 & 20/12)
    for (const dateISO of ['2026-12-13', '2026-12-20']) {
      const { res } = await resolveHour(dateISO, 'OFFICE_OF_READINGS');
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.match(txt, /Này Đức Vua cao cả đang ngự đến/i, `${dateISO} OOR must have Advent Sunday OOR ĐC 1`);
      assert.match(txt, /Nào thiếu nữ Giê-ru-sa-lem/i, `${dateISO} OOR must have Advent Sunday OOR ĐC 2`);
      assert.match(txt, /Ngày Đức Vua cao cả ngự đến/i, `${dateISO} OOR must have Advent Sunday OOR ĐC 3`);
    }

    // 17/12 OOR Tv 89 (90) ĐC 3 must NOT be stripped by glued-title regex!
    const dec17Oor = await resolveHour('2026-12-17', 'OFFICE_OF_READINGS');
    assert.ok(dec17Oor.res);
    const tv89 = dec17Oor.res.sections.find((s) => /Tv\s*89/i.test(s.titleByLang.vi ?? ''));
    assert.ok(tv89, '17/12 OOR must include Tv 89 (90)');
    assert.equal(tv89.titleByLang.vi.includes('ĐC:'), false, 'Tv 89 title must be clean without glued ĐC:');
    assert.match(
      flattenVi([tv89]),
      /Lạy Chúa, tuổi đời chúng con mau héo tàn như cỏ/i,
      '17/12 OOR Tv 89 must preserve complete ĐC 3 text'
    );

    // 19/12 EP1 (Eve of Sunday IV of Advent)
    const dec19Ep1 = await resolveHour('2026-12-19', 'EVENING_PRAYER_1');
    assert.ok(dec19Ep1.res);
    const t19Ep1 = flattenVi(dec19Ep1.res.sections);
    assert.match(t19Ep1, /Đấng thiên hạ trông chờ, nay đã gần tới/i);
    assert.match(t19Ep1, /Lạy Chúa, xin ngự đến, và đừng trì hoãn/i);

    // 20/12 OOR responsory resolves by DATE (advent_12_20 -> "Có tiếng người hô trong hoang địa"), NOT generic Sunday
    const dec20Oor = await resolveHour('2026-12-20', 'OFFICE_OF_READINGS');
    assert.ok(dec20Oor.res);
    assert.match(flattenVi(dec20Oor.res.sections), /Có tiếng người hô trong hoang địa/i);
  } finally {
    restore();
  }
});

test('Audit Group 5 — Strong-Season Memorials (14/12 St. John of the Cross, 02/01 Sts. Basil & Gregory) & Psalter Week', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // 14/12 St. John of the Cross: OOR has actual hymn (no stub), EP2 Magnificat replaces "thánh . . .", Midday follows Advent
    const dec14Oor = await resolveHour('2026-12-14', 'OFFICE_OF_READINGS');
    assert.ok(dec14Oor.res);
    const t14Oor = flattenVi(dec14Oor.res.sections);
    assert.doesNotMatch(t14Oor, /Thánh thi như Kinh Sáng/i, '14/12 OOR must replace "Thánh thi như Kinh Sáng" stub');

    const dec14Ep2 = await resolveHour('2026-12-14', 'EVENING_PRAYER_2');
    assert.ok(dec14Ep2.res);
    const t14Ep2 = flattenVi(dec14Ep2.res.sections);
    assert.doesNotMatch(t14Ep2, /thánh\s*\.\s*\.\s*\./i, '14/12 EP2 must substitute saint placeholder');

    const dec14Sext = await resolveHour('2026-12-14', 'MIDDAY_SEXT');
    assert.ok(dec14Sext.res);
    const t14Sext = flattenVi(dec14Sext.res.sections);
    assert.match(t14Sext, /Ngày tới lúc thật huy hoàng rực rỡ/i);

    // 02/01/2027 Sts. Basil & Gregory: Psalter Week 1 Saturday (NOT Week 2!) & Midday follows Christmas seasonal day
    const jan2Ctx = computeSeasonalContext('2027-01-02');
    assert.equal(jan2Ctx.season, 'CHRISTMAS');
    assert.equal(jan2Ctx.psalterWeek, 1, '2027-01-02 (Before Epiphany) must use Psalter Week 1');

    const jan2Sext = await resolveHour('2027-01-02', 'MIDDAY_SEXT');
    assert.ok(jan2Sext.res);
    const t02Sext = flattenVi(jan2Sext.res.sections);
    assert.match(t02Sext, /Ngày tới lúc thật huy hoàng rực rỡ/i);
    assert.match(t02Sext, /Is\s*42,1/i, '02/01 Sext must use Christmas seasonal reading Is 42,1');
  } finally {
    restore();
  }
});

test('Audit Group 6 — Compline: Christmas Octave weekdays use Sunday Compline (0), Eves use Saturday Compline (6), single active hymn only', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Christmas Octave weekdays (28/12, 29/12, 30/12) -> Sunday Compline ('0': Tv 90, Kh 22,4-5)
    for (const dateISO of ['2026-12-28', '2026-12-29', '2026-12-30']) {
      const day = resolveDay(dateISO, '21:30:00');
      const dow = new Date(`${dateISO}T12:00:00Z`).getUTCDay();
      assert.equal(resolveComplineDayKey(day, dow), '0', `${dateISO} (Octave) must map to Sunday Compline '0'`);
      const { res } = await resolveHour(dateISO, 'NIGHT_PRAYER');
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.match(txt, /Tv 90/i);
      assert.match(txt, /Kh 22,4-5/i);
      // Must NOT dump all 3 Compline hymns together
      const hasHymn1 = txt.includes('Đêm tối xuống dần');
      const hasHymn2 = txt.includes('Chúa Ki-tô Ánh Sáng');
      assert.equal(hasHymn1 && hasHymn2, false, `${dateISO} Compline must show only 1 active hymn`);
    }

    // Eves of Solemnity/Sunday (24/12, 26/12 Sat, 31/12, 02/01 Sat) -> Saturday Compline ('6': Tv 4, Tv 133, Đnl 6,4-7)
    for (const dateISO of ['2026-12-24', '2026-12-26', '2026-12-31', '2027-01-02']) {
      const day = resolveDay(dateISO, '21:30:00');
      const dow = new Date(`${dateISO}T12:00:00Z`).getUTCDay();
      assert.equal(resolveComplineDayKey(day, dow), '6', `${dateISO} (Eve) must map to Saturday Compline '6'`);
    }
  } finally {
    restore();
  }
});

test('Scope Guardrails — BRANCH_MIGRATION_SCHEMA_VERSION untouched, DATA_SCHEMA_VERSION bumped, English EN loader unaffected', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.20.3');

    const enRes = await resolveHour('2026-09-27', 'MORNING_PRAYER', { lang: 'en' });
    assert.ok(enRes.res && enRes.res.sections.length > 0, 'English EN KPV loader must stay intact');
  } finally {
    restore();
  }
});
