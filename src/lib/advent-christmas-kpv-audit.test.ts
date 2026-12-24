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
import { applyMiddayPsalmodyRulesToHourItems } from '../data/midday-psalmody-rules';
import { computeSeasonalContext } from '../engine/easter-calendar';
import { assembleLiturgicalHour } from '../engine/liturgical-hour-assembler';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import { shouldEnableTeDeumByRubric } from '../services/liturgical-slot-inheritance';
import type { HourSectionItem, LiturgicalHourType } from '../types/liturgy';
import {
  clearKpvBookMemoryCache,
  resolveComplineDayKey,
  resolveVerbatimPdfHourSections,
  shortenMiddayCollectConclusion,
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
    assert.match(t02Sext, /Kh\s*21,23-24/i, '02/01 Sext must use Christmas seasonal reading Kh 21,23-24');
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
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.24.1');

    const enRes = await resolveHour('2026-09-27', 'MORNING_PRAYER', { lang: 'en' });
    assert.ok(enRes.res && enRes.res.sections.length > 0, 'English EN KPV loader must stay intact');
  } finally {
    restore();
  }
});

test('Batch 1 Root Cause 1 — Post-Epiphany Weekdays (2027-01-04..09) & Baptism of the Lord (2027-01-10 OOR)', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Post-Epiphany Midday: exact 3 Post-Epiphany antiphons, proper Mon–Sat readings, responsories, no Ordinary W2 fallback
    const middayExpectations: Array<{
      dateISO: string;
      terce: RegExp;
      sext: RegExp;
      none: RegExp;
    }> = [
      { dateISO: '2027-01-04', terce: /Đnl\s*4,7/i, sext: /Is\s*12,5-6/i, none: /Tb\s*14,6-7/i },
      { dateISO: '2027-01-05', terce: /Is\s*45,13/i, sext: /Is\s*48,20/i, none: /Is\s*65,1/i },
      { dateISO: '2027-01-06', terce: /1\s*Tm\s*1,15/i, sext: /Kh\s*21,23-24/i, none: /1\s*Ga\s*1,5/i },
      { dateISO: '2027-01-07', terce: /Is\s*2,3-4/i, sext: /Is\s*9,1/i, none: /Is\s*60,4-5/i },
      { dateISO: '2027-01-08', terce: /Gr\s*31,7-8/i, sext: /Gr\s*31,11-12/i, none: /Dcr\s*8,7-8/i },
      { dateISO: '2027-01-09', terce: /Ed\s*20,41-42a/i, sext: /Ed\s*34,11-12/i, none: /Mk\s*2,12/i },
    ];

    const expectedAntByHour = {
      MIDDAY_TERCE: /Mầu nhiệm được giấu kín từ bao đời/i,
      MIDDAY_SEXT: /Đức Ki-tô đã đến loan tin mừng hoà bình/i,
      MIDDAY_NONE: /Ta đã đặt ngươi làm ánh sáng muôn dân/i,
    } as const;

    for (const row of middayExpectations) {
      for (const [hour, readingRe] of [
        ['MIDDAY_TERCE', row.terce],
        ['MIDDAY_SEXT', row.sext],
        ['MIDDAY_NONE', row.none],
      ] as const) {
        const { resolvedDay, res } = await resolveHour(row.dateISO, hour, { isSeasonalOption: true });
        assert.ok(res, `${row.dateISO} ${hour} must resolve`);
        const styled = applyMiddayPsalmodyRulesToHourItems(res.sections, {
          activeHour: hour,
          season: resolvedDay.season,
          christmasSubPeriod: computeSeasonalContext(row.dateISO).christmasSubPeriod,
          rankCode: resolvedDay.primaryCelebration?.rankCode,
          celebrationSlug: resolvedDay.primaryCelebration?.slug,
        });
        const txt = flattenVi(styled);
        assert.match(txt, expectedAntByHour[hour], `${row.dateISO} ${hour} must use Post-Epiphany antiphon`);
        assert.match(txt, readingRe, `${row.dateISO} ${hour} must use proper reading ${readingRe}`);
        assert.doesNotMatch(txt, /1\s*Cr\s*12|Đnl\s*1,16/i, `${row.dateISO} ${hour} must NOT leak Ordinary W2`);
        assert.ok(
          styled.some((s) => /^lời nguyện/i.test((s.titleByLang.vi ?? '').trim())),
          `${row.dateISO} ${hour} must include Lời nguyện`
        );
      }
    }

    // Post-Epiphany OOR: Mon 01-04 & Tue 01-05 exact responsories & Epiphany hymn
    const jan4Oor = await resolveHour('2027-01-04', 'OFFICE_OF_READINGS', { isSeasonalOption: true });
    assert.ok(jan4Oor.res);
    const t4Oor = flattenVi(jan4Oor.res.sections);
    assert.match(t4Oor, /Ba hiền sĩ thoạt nhìn Con Trẻ/i);
    assert.match(t4Oor, /Vào thời sau hết này/i);

    const jan5Oor = await resolveHour('2027-01-05', 'OFFICE_OF_READINGS', { isSeasonalOption: true });
    assert.ok(jan5Oor.res);
    const t5Oor = flattenVi(jan5Oor.res.sections);
    assert.match(t5Oor, /Ba hiền sĩ thoạt nhìn Con Trẻ/i);
    assert.match(t5Oor, /Tôi đã thấy Thần Khí tựa chim câu/i);

    // 2027-01-04 EP2 has Lời cầu & no "Lời nguyện thay đổi mỗi ngày."
    const jan4Ep2 = await resolveHour('2027-01-04', 'EVENING_PRAYER_2', { isSeasonalOption: true });
    assert.ok(jan4Ep2.res);
    const t4Ep2 = flattenVi(jan4Ep2.res.sections);
    assert.ok(jan4Ep2.res.sections.some((s) => /^lời cầu/i.test((s.titleByLang.vi ?? '').trim())));
    assert.doesNotMatch(t4Ep2, /Lời nguyện thay đổi mỗi ngày/i);

    // 2027-01-06 MP has Lời cầu; 2027-01-07 MP has full Benedictus + Lời cầu
    const jan6Mp = await resolveHour('2027-01-06', 'MORNING_PRAYER', { isSeasonalOption: true });
    assert.ok(jan6Mp.res);
    assert.ok(jan6Mp.res.sections.some((s) => /^lời cầu/i.test((s.titleByLang.vi ?? '').trim())));

    const jan7Mp = await resolveHour('2027-01-07', 'MORNING_PRAYER', { isSeasonalOption: true });
    assert.ok(jan7Mp.res);
    const t7Mp = flattenVi(jan7Mp.res.sections);
    assert.match(t7Mp, /Chúc tụng Đức Chúa là Thiên Chúa/i, '2027-01-07 MP must restore full Benedictus text');
    assert.ok(jan7Mp.res.sections.some((s) => /^lời cầu/i.test((s.titleByLang.vi ?? '').trim())));

    // 2027-01-10 Baptism of the Lord OOR
    const jan10Oor = await resolveHour('2027-01-10', 'OFFICE_OF_READINGS');
    assert.ok(jan10Oor.res);
    const t10Oor = flattenVi(jan10Oor.res.sections);
    assert.match(t10Oor, /Ba hiền sĩ thoạt nhìn Con Trẻ/i);
    assert.match(t10Oor, /Tv\s*28/i);
    assert.match(t10Oor, /Đây là Con Ta yêu dấu/i);
    assert.ok(jan10Oor.res.sections.some((s) => /^lời nguyện/i.test((s.titleByLang.vi ?? '').trim())));
  } finally {
    restore();
  }
});

test('Batch 1 Root Cause 2 — Feast Stub Expansion (2026-11-30 St. Andrew) & Common Midday Antiphons', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // St. Andrew Morning Prayer: expanded from THANH_TONG_DO with Sunday W1 psalms + 3 St. Andrew proper antiphons
    const nov30Mp = await resolveHour('2026-11-30', 'MORNING_PRAYER');
    assert.ok(nov30Mp.res);
    const t30Mp = flattenVi(nov30Mp.res.sections);
    assert.ok(nov30Mp.res.sections.length >= 7, '2026-11-30 St. Andrew MP must expand beyond 2-section stub');
    assert.match(t30Mp, /Tv\s*62/i);
    assert.match(t30Mp, /Đn\s*3/i);
    assert.match(t30Mp, /Tv\s*149/i);
    assert.match(t30Mp, /Một trong hai người đi theo Chúa là ông Anrê/i);
    assert.match(t30Mp, /Chúa đã chọn ông Anrê làm của lễ thơm tho ngọt ngào/i);
    assert.match(t30Mp, /Ông Anrê về nói với em là Simon/i);
    assert.ok(nov30Mp.res.sections.some((s) => /^lời chúa/i.test((s.titleByLang.vi ?? '').trim())));
    assert.ok(nov30Mp.res.sections.some((s) => /^xướng đáp/i.test((s.titleByLang.vi ?? '').trim())));
    assert.ok(nov30Mp.res.sections.some((s) => /^lời cầu/i.test((s.titleByLang.vi ?? '').trim())));
    assert.ok(nov30Mp.res.sections.some((s) => /^lời nguyện/i.test((s.titleByLang.vi ?? '').trim())));

    // St. Andrew Evening Prayer II: Common of Apostles psalms + 3 St. Andrew proper antiphons, no leaked Virgin Common
    const nov30Ep2 = await resolveHour('2026-11-30', 'EVENING_PRAYER_2');
    assert.ok(nov30Ep2.res);
    const t30Ep2 = flattenVi(nov30Ep2.res.sections);
    assert.ok(nov30Ep2.res.sections.length >= 7, '2026-11-30 St. Andrew EP2 must expand cleanly');
    assert.match(t30Ep2, /Tv\s*115/i);
    assert.match(t30Ep2, /Tv\s*125/i);
    assert.match(t30Ep2, /Ep\s*1/i);
    assert.match(t30Ep2, /Chúa thấy hai ông Phêrô và Anrê/i);
    assert.match(t30Ep2, /Chúa bảo các ông rằng/i);
    assert.match(t30Ep2, /Họ bỏ lưới bỏ thuyền/i);
    assert.doesNotMatch(t30Ep2, /Phần Chung Thánh Trinh Nữ/i, '2026-11-30 EP2 must trim leaked Virgin Common tail');

    // St. Andrew Midday Terce: keeps Common of Apostles antiphon, NEVER Advent weekday antiphon
    const { resolvedDay: day30, res: nov30Terce } = await resolveHour('2026-11-30', 'MIDDAY_TERCE');
    assert.ok(nov30Terce);
    const styledTerce = applyMiddayPsalmodyRulesToHourItems(nov30Terce.sections, {
      activeHour: 'MIDDAY_TERCE',
      season: day30.season,
      rankCode: day30.primaryCelebration?.rankCode,
      celebrationSlug: day30.primaryCelebration?.slug,
    });
    const t30Terce = flattenVi(styledTerce);
    assert.match(
      t30Terce,
      /Anh em hãy đi rao giảng Tin Mừng Nước Thiên Chúa/i,
      '2026-11-30 Terce must use Common of Apostles antiphon'
    );
    assert.doesNotMatch(
      t30Terce,
      /Như lời các ngôn sứ/i,
      '2026-11-30 Terce must NOT overwrite Common antiphon with Advent weekday antiphon'
    );
  } finally {
    restore();
  }
});

test('Batch 1 Root Cause 3 — 2027-01-02 Before-Epiphany Midday Short Readings (1 Tm 1,15 / Kh 21,23-24 / 1 Ga 1,5)', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    for (const [hour, expectedRef, expectedResp] of [
      ['MIDDAY_TERCE', /1\s*Tm\s*1,15/i, /Chúa nhớ lại ân tình và tín nghĩa/i],
      ['MIDDAY_SEXT', /Kh\s*21,23-24/i, /Toàn cõi đất này đã xem thấy/i],
      ['MIDDAY_NONE', /1\s*Ga\s*1,5/i, /Tín nghĩa ân tình nay hội ngộ/i],
    ] as const) {
      const { res } = await resolveHour('2027-01-02', hour);
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.match(txt, expectedRef, `2027-01-02 ${hour} must include ${expectedRef}`);
      assert.match(txt, expectedResp, `2027-01-02 ${hour} must include Christmas responsory ${expectedResp}`);
    }
  } finally {
    restore();
  }
});

test('Batch 1 Root Cause 4 — Trailing PDF Bleed Cleanup in Responsories & Psalms', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // 2026-12-14 & 2027-01-02 (THANH_TIEN_SI OOR): no "Lời nguyện khi..." junk in responsory
    for (const dateISO of ['2026-12-14', '2027-01-02']) {
      const { res } = await resolveHour(dateISO, 'OFFICE_OF_READINGS');
      assert.ok(res);
      const respSec = res.sections.find((s) => /^xướng đáp/i.test((s.titleByLang.vi ?? '').trim()));
      assert.ok(respSec, `${dateISO} OOR must have Xướng đáp`);
      assert.doesNotMatch(
        flattenVi([respSec]),
        /Lời nguyện khi/i,
        `${dateISO} OOR responsory must strip trailing "Lời nguyện khi..." PDF bleed`
      );
    }

    // 2027-01-10 Baptism of the Lord Midday: no "Giờ Ba/Sáu/Chín" bleed in Tv 75, II or responsories
    for (const hour of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
      const { res } = await resolveHour('2027-01-10', hour);
      assert.ok(res);
      for (const sec of res.sections) {
        const title = (sec.titleByLang.vi ?? '').trim();
        if (/^xướng đáp/i.test(title)) {
          assert.doesNotMatch(
            flattenVi([sec]),
            /Giờ\s+(?:Ba|Sáu|Chín)/i,
            `2027-01-10 ${hour} responsory must strip trailing Giờ Ba/Sáu/Chín junk`
          );
        }
        if (/Tv\s*75/i.test(title)) {
          const blocks = sec.blocksByLang.vi ?? [];
          assert.equal(
            blocks.some((b) => b.type === 'paragraph' && /^Giờ\s+Ba$/i.test((b.text ?? '').trim())),
            false,
            `2027-01-10 ${hour} Tv 75 must strip trailing "Giờ Ba" junk`
          );
        }
      }
    }
  } finally {
    restore();
  }
});

test('23-Day Audit Root Cause 1 & 2 — Multi-year Christmas Psalter Week (IV -> I -> II) and Te Deum GILH §68', () => {
  // 2026–2027 (Dec 25 Fri, Holy Family Sun Dec 27, Epiphany Sun Jan 3)
  assert.equal(computeSeasonalContext('2026-12-25').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2026-12-26').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2026-12-27').psalterWeek, 1);
  assert.equal(computeSeasonalContext('2027-01-02').psalterWeek, 1);
  assert.equal(computeSeasonalContext('2027-01-03').psalterWeek, 2);
  assert.equal(computeSeasonalContext('2027-01-08').psalterWeek, 2);

  // 2022–2023 (Dec 25 Sun -> NO Sunday between Dec 26–31; Holy Family on Fri Dec 30; Week I starts Jan 1)
  assert.equal(computeSeasonalContext('2022-12-25').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2022-12-30').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2022-12-31').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2023-01-01').psalterWeek, 1);
  assert.equal(computeSeasonalContext('2023-01-08').psalterWeek, 2);

  // 2027–2028 (Dec 25 Sat, Holy Family Sun Dec 26)
  assert.equal(computeSeasonalContext('2027-12-25').psalterWeek, 4);
  assert.equal(computeSeasonalContext('2027-12-26').psalterWeek, 1);
  assert.equal(computeSeasonalContext('2028-01-02').psalterWeek, 2);

  // Te Deum GILH §68: Advent Sunday ON, Advent weekday OFF, Lent Sunday OFF, Octave ON, Jan 2 & Jan 4–8 OFF
  assert.equal(
    shouldEnableTeDeumByRubric({ dateISO: '2026-12-20', rankCode: 'SUNDAY_ADVENT_LENT_EASTER', season: 'ADVENT' }),
    true
  );
  assert.equal(
    shouldEnableTeDeumByRubric({ dateISO: '2026-12-21', rankCode: 'WEEKDAY_PRIVILEGED', season: 'ADVENT' }),
    false
  );
  assert.equal(
    shouldEnableTeDeumByRubric({ dateISO: '2027-02-21', rankCode: 'SUNDAY_ADVENT_LENT_EASTER', season: 'LENT' }),
    false
  );
  assert.equal(
    shouldEnableTeDeumByRubric({ dateISO: '2026-12-29', rankCode: 'CHRISTMAS_OCTAVE', season: 'CHRISTMAS' }),
    true
  );
  assert.equal(
    shouldEnableTeDeumByRubric({ dateISO: '2027-01-02', rankCode: 'OBLIGATORY_MEMORIAL', season: 'CHRISTMAS' }),
    false
  );
  assert.equal(
    shouldEnableTeDeumByRubric({ dateISO: '2027-01-06', rankCode: 'WEEKDAY_ORDINARY', season: 'CHRISTMAS' }),
    false
  );
});

test('23-Day Audit Root Cause 3 — Compline: zero Triduum leaks outside Triduum, single exact Collect, hidden (Halêluia), Vigil metadata, 3 fixed typos', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Normal weekdays (Wed 12-23, Thu 12-17, Fri 12-18) — zero Triduum leak, zero (Halêluia), typos fixed
    const wed = await resolveHour('2026-12-23', 'NIGHT_PRAYER');
    assert.ok(wed.res);
    const wedTxt = flattenVi(wed.res.sections);
    assert.doesNotMatch(wedTxt, /lay Chúa/i, 'Wed Tv 129 must fix "lay Chúa" -> "lạy Chúa"');
    assert.doesNotMatch(wedTxt, /\(Ha-?lê-?lui-?a\)/i, 'Nunc Dimittis must hide (Halêluia) outside Easter');

    const thu = await resolveHour('2026-12-17', 'NIGHT_PRAYER');
    assert.ok(thu.res);
    assert.doesNotMatch(flattenVi(thu.res.sections), /Tam nhật Thánh/i, 'Normal Thu Compline must NOT contain Triduum leak');

    const fri = await resolveHour('2026-12-18', 'NIGHT_PRAYER');
    assert.ok(fri.res);
    const friTxt = flattenVi(fri.res.sections);
    assert.doesNotMatch(friTxt, /Tam nhật Thánh/i, 'Normal Fri Compline must NOT contain Triduum leak');
    assert.match(friTxt, /con kêu cứu đêm ngày/i, 'Fri Tv 87 antiphon must read "con kêu cứu đêm ngày"');
    assert.match(friTxt, /được trỗi dậy/i, 'Fri Collect must read "được trỗi dậy"');

    // Non-Sunday Solemnity eve (24/12 before Christmas, 31/12 before Mary Mother of God): single "thăm viếng nhà này" prayer, NO raw rubric
    for (const dateISO of ['2026-12-24', '2026-12-31']) {
      const { res } = await resolveHour(dateISO, 'NIGHT_PRAYER');
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.doesNotMatch(txt, /Tam nhật Thánh/i);
      assert.doesNotMatch(txt, /Sau Kinh Chiều I các ngày lễ trọng không trùn/i, `${dateISO} must strip raw "(Sau Kinh Chiều I...)" rubric`);
      assert.match(txt, /xin thăm viếng nhà này/i, `${dateISO} non-Sunday Solemnity eve must use "xin thăm viếng nhà này"`);
      assert.doesNotMatch(txt, /xin viếng thăm chúng con đêm nay/i, `${dateISO} must NOT include Saturday prayer alongside Solemnity prayer`);
    }

    // Saturday eve before Sunday (19/12, 26/12 Sat before Holy Family, 02/01 Sat before Epiphany): Saturday prayer ONLY
    for (const dateISO of ['2026-12-19', '2026-12-26', '2027-01-02']) {
      const { res } = await resolveHour(dateISO, 'NIGHT_PRAYER');
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.doesNotMatch(txt, /Sau Kinh Chiều I các ngày lễ trọng không trùn/i);
      assert.match(txt, /xin viếng thăm chúng con đêm nay/i);
      assert.doesNotMatch(txt, /xin thăm viếng nhà này/i);
    }

    // Sunday evening (20/12, 27/12, 03/01): Sunday prayer ONLY
    for (const dateISO of ['2026-12-20', '2026-12-27', '2027-01-03']) {
      const { res } = await resolveHour(dateISO, 'NIGHT_PRAYER');
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.doesNotMatch(txt, /Sau Kinh Chiều II các ngày lễ trọng không trùn/i);
      assert.match(txt, /chúng con khiêm tốn dâng lời khẩn nguyện/i);
      assert.doesNotMatch(txt, /xin thăm viếng nhà này/i);
    }

    // Vigil Night Prayer metadata switches to tomorrow's Solemnity/Feast of the Lord
    for (const [dateISO, expectedSlug, expectedVigilTitle] of [
      ['2026-12-24', 'nativity-of-the-lord', /Giáng Sinh/i],
      ['2026-12-26', 'holy-family', /Thánh Gia/i],
      ['2026-12-31', 'mary-mother-of-god', /Ma-?ri-?a.*Đức Mẹ Chúa Trời/i],
      ['2027-01-02', 'epiphany-of-the-lord', /Hiển Linh/i],
    ] as const) {
      const day = resolveDay(dateISO, '21:30:00');
      assert.equal(
        day.firstVespersContext?.celebration.slug,
        expectedSlug,
        `${dateISO} 21:30 must expose firstVespersContext for ${expectedSlug}`
      );
      assert.equal(
        day.primaryCelebration.slug,
        expectedSlug,
        `${dateISO} 21:30 Vigil Night Prayer must promote ${expectedSlug} to primaryCelebration`
      );
      const assembled = await assembleLiturgicalHour(day, 'NIGHT_PRAYER');
      assert.ok(assembled, `${dateISO} Vigil Night Prayer must assemble`);
      assert.match(
        assembled.sourceLabel,
        expectedVigilTitle,
        `${dateISO} Vigil Night Prayer sourceLabel must reflect ${expectedSlug}, got: ${assembled.sourceLabel}`
      );
    }
  } finally {
    restore();
  }
});

test('23-Day Audit Root Cause 4, 5, 6, 7 & PDF Cleanups — Single EP Giáo đầu, synced Invitatory, Christmas season, clean ĐC:, short Midday Collect, and all 8 PDF cleanups', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    // Root Cause 4: Evening Prayer single canonical Giáo đầu (no "xin mở miệng con", no "Sáng danh Đức Chúa Cha", no "Sáng danh...")
    for (const [dateISO, hour] of [
      ['2026-12-24', 'EVENING_PRAYER_1'],
      ['2026-12-26', 'EVENING_PRAYER_1'],
      ['2026-12-28', 'EVENING_PRAYER_2'],
      ['2026-12-31', 'EVENING_PRAYER_1'],
      ['2027-01-02', 'EVENING_PRAYER_1'],
      ['2027-01-04', 'EVENING_PRAYER_2'],
      ['2027-01-06', 'EVENING_PRAYER_2'],
    ] as const) {
      const { res } = await resolveHour(dateISO, hour);
      assert.ok(res);
      const txt = flattenVi(res.sections);
      assert.doesNotMatch(txt, /xin mở miệng con/i, `${dateISO} ${hour} must NOT have "xin mở miệng con"`);
      assert.doesNotMatch(txt, /Sáng danh Đức Chúa Cha/i, `${dateISO} ${hour} must NOT have "Sáng danh Đức Chúa Cha"`);
      assert.doesNotMatch(txt, /Sáng danh\.\.\./i, `${dateISO} ${hour} must expand abbreviated "Sáng danh..."`);
      assert.match(txt, /Lạy Chúa Trời, xin tới giúp con/i, `${dateISO} ${hour} must open with "Lạy Chúa Trời, xin tới giúp con."`);
    }

    // Root Cause 5: Synced Invitatory across OOR & Lauds (01/01, 03/01, 06–08/01) + full 2 OOR readings on 06–08/01
    for (const [dateISO, expectedInv] of [
      ['2027-01-01', /hát mừng Trinh Mẫu Ma-?ri-?a/i],
      ['2027-01-03', /Đức Ki-?tô xuất hiện cho ta thấy/i],
      ['2027-01-06', /Đức Ki-?tô xuất hiện cho ta thấy/i],
      ['2027-01-07', /Đức Ki-?tô xuất hiện cho ta thấy/i],
      ['2027-01-08', /Đức Ki-?tô xuất hiện cho ta thấy/i],
    ] as const) {
      const oor = await resolveHour(dateISO, 'OFFICE_OF_READINGS');
      const mp = await resolveHour(dateISO, 'MORNING_PRAYER');
      assert.ok(oor.res && mp.res);
      assert.match(oor.res.invitatoryAntiphon ?? '', expectedInv, `${dateISO} OOR invitatory mismatch`);
      assert.match(mp.res.invitatoryAntiphon ?? '', expectedInv, `${dateISO} Lauds invitatory mismatch`);
      assert.match(flattenVi(mp.res.sections), expectedInv, `${dateISO} Lauds sections must display invitatory ĐC`);
    }

    for (const dateISO of ['2027-01-06', '2027-01-07', '2027-01-08']) {
      const oor = await resolveHour(dateISO, 'OFFICE_OF_READINGS');
      assert.ok(oor.res);
      const titles = oor.res.sections.map((s) => s.titleByLang.vi ?? '').join(' | ');
      assert.match(titles, /Bài đọc I/i, `${dateISO} OOR must include Bài đọc I`);
      assert.match(titles, /Bài đọc II/i, `${dateISO} OOR must include Bài đọc II`);
    }

    // Root Cause 6: Christmas subtitle = "Mùa Giáng Sinh" & Holy Family clean "ĐC:" (no "ĐC (Năm X):")
    const dec25 = resolveDay('2026-12-25', '09:00:00');
    assert.equal(dec25.primaryCelebration.subtitle, 'Mùa Giáng Sinh');

    for (const [dateISO, hour] of [
      ['2026-12-26', 'EVENING_PRAYER_1'],
      ['2026-12-27', 'MORNING_PRAYER'],
      ['2026-12-27', 'EVENING_PRAYER_2'],
    ] as const) {
      const { res } = await resolveHour(dateISO, hour);
      assert.ok(res);
      const allLabels = res.sections.flatMap((s) => (s.blocksByLang.vi ?? []).map((b) => b.label ?? ''));
      assert.equal(
        allLabels.some((lbl) => /ĐC\s*\(Năm/i.test(lbl)),
        false,
        `${dateISO} ${hour} must use clean "ĐC:" without "(Năm X)"`
      );
    }

    // Root Cause 7: Midday short Collect ending (GILH §54)
    assert.equal(
      shortenMiddayCollectConclusion(
        'Lạy Chúa, xin ban ơn cho chúng con. Người là Thiên Chúa hằng sống và hiển trị cùng Chúa, hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời.'
      ),
      'Lạy Chúa, xin ban ơn cho chúng con. Người hằng sống và hiển trị muôn đời.'
    );
    const midday1225 = await resolveHour('2026-12-25', 'MIDDAY_SEXT');
    assert.ok(midday1225.res);
    const middayCollectSec = midday1225.res.sections.find((s) => /^lời nguyện/i.test((s.titleByLang.vi ?? '').trim()));
    assert.ok(middayCollectSec);
    assert.doesNotMatch(
      flattenVi([middayCollectSec]),
      /hiệp nhất với Chúa Thánh Thần/i,
      'Midday Collect must use short conclusion per GILH §54'
    );

    // NHÓM 2 PDF Cleanups:
    // 1. psalter-w3-d6 (19/12 Midday): no "Tuần IV Tuần IV"
    const dec19Terce = await resolveHour('2026-12-19', 'MIDDAY_TERCE');
    assert.ok(dec19Terce.res);
    assert.doesNotMatch(flattenVi(dec19Terce.res.sections), /Tuần IV\s+Tuần IV/i);

    // 2 & 3. Holy Family & 12-28..30 collects: no next-day bleed
    for (const dateISO of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']) {
      const { res } = await resolveHour(dateISO, 'EVENING_PRAYER_2');
      assert.ok(res);
      assert.doesNotMatch(flattenVi(res.sections), /(?:26|29|30|31)-12\s*Kinh Sách/i);
    }

    // 4 & 7. 2027-01-02 (Sts. Basil & Gregory): clean THANH_TIEN_SI hymn & Tv 104 (105) OOR psalms
    const jan02Mp = await resolveHour('2027-01-02', 'MORNING_PRAYER');
    assert.ok(jan02Mp.res);
    assert.doesNotMatch(flattenVi(jan02Mp.res.sections), /Ca vịnh tuần I Chúa nhật/i);

    const jan02Oor = await resolveHour('2027-01-02', 'OFFICE_OF_READINGS');
    assert.ok(jan02Oor.res);
    const jan02OorTxt = flattenVi(jan02Oor.res.sections);
    assert.match(jan02OorTxt, /Tv\s*104\s*\(105\)/i, '2027-01-02 OOR must use Tv 104 (105) historical psalm');
    assert.match(jan02OorTxt, /Hãy tạ ơn Chúa, và nhớ lại những kỳ công/i);
    assert.doesNotMatch(jan02OorTxt, /Nuớc Trời/i);

    // 5. after-epiphany-mon (2027-01-04) EP2 Magnificat: no leaked "Lời cầu thay đổi mỗi ngày"
    const jan04Ep = await resolveHour('2027-01-04', 'EVENING_PRAYER_2');
    assert.ok(jan04Ep.res);
    const magSec = jan04Ep.res.sections.find((s) => /Magnificat/i.test(s.titleByLang.vi ?? ''));
    assert.ok(magSec);
    assert.doesNotMatch(flattenVi([magSec]), /Lời cầu thay đổi mỗi ngày/i);

    // 6. Wed W2 Lauds (2027-01-06): Tc 1 Sm 2,1-10 in its own psalmody section + space fix
    const jan06Mp = await resolveHour('2027-01-06', 'MORNING_PRAYER');
    assert.ok(jan06Mp.res);
    assert.ok(
      jan06Mp.res.sections.some((s) => /1\s*Sm\s*2,1-10/i.test(s.titleByLang.vi ?? '')),
      'Wed W2 Lauds must have separate Tc 1 Sm 2,1-10 section'
    );
    assert.match(flattenVi(jan06Mp.res.sections), /thánh thiện, có thần nào/i);

    // 8. Epiphany OOR hymn: 7 stanzas × 4 lines + "một dược" & "rỡ ràng"
    const jan03Oor = await resolveHour('2027-01-03', 'OFFICE_OF_READINGS');
    assert.ok(jan03Oor.res);
    const epiphanyHymn = jan03Oor.res.sections.find((s) => /^thánh thi$/i.test((s.titleByLang.vi ?? '').trim()));
    assert.ok(epiphanyHymn);
    const hymnVerses = (epiphanyHymn.blocksByLang.vi ?? []).filter((b) => b.type === 'verse');
    assert.equal(hymnVerses.length, 7);
    for (const v of hymnVerses) {
      assert.equal(v.lines?.length, 4, 'Each Epiphany OOR hymn stanza must have 4 lines');
    }
    const hymnTxt = flattenVi([epiphanyHymn]);
    assert.match(hymnTxt, /một dược/i);
    assert.match(hymnTxt, /rỡ ràng/i);
    assert.doesNotMatch(hymnTxt, /mộc dược|rỡ rang/i);
  } finally {
    restore();
  }
});

