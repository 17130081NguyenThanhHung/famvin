import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  applyFirstHourOfDayToHourItems,
  DEFAULT_FIRST_HOUR_OF_DAY,
  FIRST_HOUR_OF_DAY_STORAGE_KEY,
  getInvitatoryToggleLabels,
  INVITATORY_PSALMS,
  loadFirstHourOfDay,
  saveFirstHourOfDay,
} from '../data/invitatory-psalms';
import { UI_LABELS } from './i18n';
import { enforceStrictHourSlotUniqueness } from '../data/hour-slot-integrity';
import {
  applyResolvedSlotsToHourSections,
  CANONICAL_TE_DEUM_PARAGRAPHS_VI,
  CANONICAL_TE_DEUM_SECTION,
  resolveHourSlotsWithInheritance,
  shouldEnableTeDeumByRubric,
} from '../services/liturgical-slot-inheritance';
import {
  clearKpvBookMemoryCache,
  injectOorReadingsIntoPdfSections,
  loadOorReadingsVi,
  lookupOorReadingsEntry,
  resolveVerbatimPdfHourSections,
  type OorReadingsViData,
  type PdfHourSection,
} from './kpv-book-loader';
import { resolveLiturgicalDaySafe } from '../engine/precedence-engine';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { HourSectionItem, LiturgicalSlotId } from '../types/liturgy';

const PUBLIC_ROOT = path.resolve(process.cwd(), 'public');

function installPublicFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL): Promise<Response> => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    const cleanPath = urlStr.split('?')[0].replace(/^\/+/, '');
    const absPath = path.join(PUBLIC_ROOT, cleanPath);
    if (!fs.existsSync(absPath)) {
      return new Response('Not Found', { status: 404 });
    }
    const raw = fs.readFileSync(absPath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }) as typeof fetch;
  return () => {
    globalThis.fetch = originalFetch;
  };
}

function resolveDay(dateISO: string, branchCode = 'CM') {
  return resolveLiturgicalDaySafe({
    instant: new Date(`${dateISO}T08:00:00Z`),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'vi',
  }).day;
}

function getAllSectionText(sec: HourSectionItem | undefined): string {
  if (!sec) return '';
  const blocks = sec.blocksByLang?.vi ?? sec.blocksByLang?.en ?? [];
  return blocks
    .map((b) =>
      [
        b.label ?? '',
        b.text ?? '',
        b.leader ?? '',
        b.people ?? '',
        ...(Array.isArray(b.lines) ? b.lines : []),
      ].join(' ')
    )
    .join('\n');
}

// ============================================================================
// 1. First Hour of the Day (Kinh đầu tiên trong ngày: Kinh Sách | Kinh Sáng)
// ============================================================================

test('First hour of the day defaults to MORNING_PRAYER and persists to localStorage key vincentian_first_hour_of_day_v1', () => {
  assert.equal(FIRST_HOUR_OF_DAY_STORAGE_KEY, 'vincentian_first_hour_of_day_v1');
  assert.equal(DEFAULT_FIRST_HOUR_OF_DAY, 'MORNING_PRAYER');

  const store = new Map<string, string>();
  const prevWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    },
  };
  try {
    assert.equal(loadFirstHourOfDay(), 'MORNING_PRAYER');
    saveFirstHourOfDay('OFFICE_OF_READINGS');
    assert.equal(store.get('vincentian_first_hour_of_day_v1'), 'OFFICE_OF_READINGS');
    assert.equal(loadFirstHourOfDay(), 'OFFICE_OF_READINGS');

    saveFirstHourOfDay('MORNING_PRAYER');
    assert.equal(loadFirstHourOfDay(), 'MORNING_PRAYER');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }
});

test('applyFirstHourOfDayToHourItems toggles Invitatory Opening & Psalm Selector cleanly between OFFICE_OF_READINGS and MORNING_PRAYER', () => {
  const sampleOorSections: HourSectionItem[] = [
    {
      id: 'oor-gd',
      titleByLang: { vi: 'Giáo đầu', en: 'Introduction' },
      blocksByLang: {
        vi: [
          {
            type: 'response',
            role: 'PRESIDER',
            leader: 'Lạy Chúa Trời, xin tới giúp con.',
            people: 'Muôn lạy Chúa, xin mau phù trợ.',
          },
        ],
      },
    },
    {
      id: 'oor-hymn',
      titleByLang: { vi: 'Thánh thi', en: 'Hymn' },
      blocksByLang: { vi: [{ type: 'verse', lines: ['Ngôi Lời từ chốn cao quang'] }] },
    },
  ];

  const sampleMorningSections: HourSectionItem[] = [
    {
      id: 'mp-gd',
      titleByLang: { vi: 'Giáo đầu', en: 'Invitatory' },
      blocksByLang: {
        vi: [
          {
            type: 'response',
            role: 'PRESIDER',
            leader: 'Lạy Chúa Trời, xin mở miệng con,',
            people: 'cho con cất tiếng ngợi khen Ngài.',
          },
          {
            type: 'antiphon',
            role: 'ALL',
            label: 'ĐC:',
            text: 'Chúa cao cả đã gần ngự đến, ta hãy cùng phủ phục suy tôn.',
          },
        ],
      },
    },
    {
      id: 'mp-tv94',
      titleByLang: { vi: 'Thánh vịnh 94 (95)', en: 'Psalm 95 (94)' },
      citation: 'Tv 94 (95)',
      blocksByLang: { vi: INVITATORY_PSALMS['94'].versesVi },
    },
    {
      id: 'mp-hymn',
      titleByLang: { vi: 'Thánh thi', en: 'Hymn' },
      blocksByLang: { vi: [{ type: 'verse', lines: ['Tiếng hô vang giữa màn đêm'] }] },
    },
  ];

  const dayAntiphon = 'Chúa cao cả đã gần ngự đến, ta hãy cùng phủ phục suy tôn.';

  // Case A: firstHourOfDay = MORNING_PRAYER
  // A1: Viewing OFFICE_OF_READINGS -> standard opening, NO Invitatory Psalm / Selector / Antiphon
  const oorWhenMorningFirst = applyFirstHourOfDayToHourItems({
    sections: sampleOorSections,
    activeHour: 'OFFICE_OF_READINGS',
    firstHourOfDay: 'MORNING_PRAYER',
    selectedPsalmId: '94',
    season: 'ADVENT',
    invitatoryAntiphonVi: dayAntiphon,
    hasVietnameseHour: true,
  });
  assert.equal(oorWhenMorningFirst.invitatoryPsalmSectionId, null);
  assert.equal(oorWhenMorningFirst.sections.length, 2);
  const oorStdTextVi = getAllSectionText(oorWhenMorningFirst.sections[0]);
  assert.ok(oorStdTextVi.includes('Lạy Chúa Trời, xin tới giúp con.'));
  assert.ok(oorStdTextVi.includes('Muôn lạy Chúa, xin mau phù trợ.'));
  assert.ok(oorStdTextVi.includes('Ha-lê-lui-a.'));
  assert.equal(oorStdTextVi.includes(dayAntiphon), false);
  const oorStdEnBlocks = oorWhenMorningFirst.sections[0].blocksByLang?.en ?? [];
  assert.ok(oorStdEnBlocks.some((b) => b.leader === 'God, come to my assistance.'));
  assert.ok(oorStdEnBlocks.some((b) => (b.text ?? '').includes('Alleluia.')));

  // A2: Viewing MORNING_PRAYER -> full Invitatory Opening + Antiphon + chosen Invitatory Psalm (Tv 99)
  const mpWhenMorningFirst = applyFirstHourOfDayToHourItems({
    sections: sampleMorningSections,
    activeHour: 'MORNING_PRAYER',
    firstHourOfDay: 'MORNING_PRAYER',
    selectedPsalmId: '99',
    season: 'ADVENT',
    hasVietnameseHour: true,
  });
  assert.ok(mpWhenMorningFirst.invitatoryPsalmSectionId !== null);
  assert.equal(mpWhenMorningFirst.sections[1].citation, 'Tv 99 (100)');
  const mpInvText = getAllSectionText(mpWhenMorningFirst.sections[0]);
  assert.ok(mpInvText.includes('Lạy Chúa Trời, xin mở miệng con,'));
  assert.ok(mpInvText.includes(dayAntiphon));

  // Case B: firstHourOfDay = OFFICE_OF_READINGS
  // B1: Viewing OFFICE_OF_READINGS -> inserts full Invitatory Opening + day's Antiphon + Invitatory Psalm BEFORE Thánh thi
  const oorWhenOorFirst = applyFirstHourOfDayToHourItems({
    sections: sampleOorSections,
    activeHour: 'OFFICE_OF_READINGS',
    firstHourOfDay: 'OFFICE_OF_READINGS',
    selectedPsalmId: '66',
    season: 'ADVENT',
    invitatoryAntiphonVi: dayAntiphon,
    hasVietnameseHour: true,
  });
  assert.ok(oorWhenOorFirst.invitatoryPsalmSectionId !== null);
  assert.equal(oorWhenOorFirst.sections.length, 3);
  const oorInvText = getAllSectionText(oorWhenOorFirst.sections[0]);
  assert.ok(oorInvText.includes('Lạy Chúa Trời, xin mở miệng con,'));
  assert.ok(oorInvText.includes('cho con cất tiếng ngợi khen Ngài.'));
  assert.ok(oorInvText.includes(dayAntiphon));
  assert.equal(oorWhenOorFirst.sections[1].citation, 'Tv 66 (67)');
  assert.equal(oorWhenOorFirst.sections[2].titleByLang?.vi, 'Thánh thi');

  // B2: Viewing MORNING_PRAYER -> hides Invitatory Psalm Selector, strips Tv 94 & Antiphon, shows standard opening
  const mpWhenOorFirst = applyFirstHourOfDayToHourItems({
    sections: sampleMorningSections,
    activeHour: 'MORNING_PRAYER',
    firstHourOfDay: 'OFFICE_OF_READINGS',
    selectedPsalmId: '94',
    season: 'LENT',
    hasVietnameseHour: true,
  });
  assert.equal(mpWhenOorFirst.invitatoryPsalmSectionId, null);
  assert.equal(mpWhenOorFirst.sections.length, 2);
  assert.equal(mpWhenOorFirst.sections[1].titleByLang?.vi, 'Thánh thi');
  const mpLentStdText = getAllSectionText(mpWhenOorFirst.sections[0]);
  assert.ok(mpLentStdText.includes('Lạy Chúa Trời, xin tới giúp con.'));
  assert.equal(mpLentStdText.includes('Ha-lê-lui-a'), false, 'Lent standard opening must omit Ha-lê-lui-a.');
  assert.equal(mpLentStdText.includes(dayAntiphon), false, 'Non-first Morning Prayer must hide Invitatory Antiphon');
  const mpLentEnText = (mpWhenOorFirst.sections[0].blocksByLang?.en ?? [])
    .map((b) => `${b.leader ?? ''} ${b.people ?? ''} ${b.text ?? ''}`)
    .join(' ');
  assert.ok(mpLentEnText.includes('God, come to my assistance.'));
  assert.equal(mpLentEnText.includes('Alleluia'), false, 'Lent EN standard opening must omit Alleluia.');
});

// ============================================================================
// 2. Full Office of Readings from /public/data/kpv-book/oor-readings-vi.json
// ============================================================================

test('Office of Readings loads full transitionResponsory, Reading I, Responsory I, Reading II, Responsory II for 2026-12-22..2026-12-25', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();

  try {
    const oorJson = await loadOorReadingsVi();
    assert.equal(oorJson.version, '2026.12.24.1');
    assert.equal(oorJson.teDeum?.paragraphs.length, 14);

    for (const dateISO of ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']) {
      const expected = oorJson.byDate[dateISO];
      assert.ok(expected, `Expected entry in oor-readings-vi.json for ${dateISO}`);

      const day = resolveDay(dateISO, 'CM');
      const res = await resolveVerbatimPdfHourSections({
        resolvedDay: day,
        activeHour: 'OFFICE_OF_READINGS',
      });
      assert.ok(res && res.sections.length > 0, `OOR must resolve for ${dateISO}`);

      // Placeholder rubric note MUST be completely replaced
      assert.equal(
        res.sections.some((s) => s.id.includes('oor-readings-rubric-note')),
        false,
        `${dateISO} must not show oor-readings-rubric-note placeholder`
      );

      // Invitatory antiphon exposed for First-Hour-of-Day toggle
      assert.equal(
        res.invitatoryAntiphon,
        expected.invitatoryAntiphon,
        `${dateISO} must expose invitatoryAntiphon from oor-readings-vi.json`
      );

      const titles = res.sections.map((s) => s.titleByLang?.vi ?? '');
      const transIdx = titles.findIndex((t) => /^Xướng đáp$/i.test(t.trim()));
      const r1Idx = titles.findIndex((t) => /^Bài đọc I$/i.test(t.trim()));
      const resp1Idx = titles.findIndex((t) => /^Xướng đáp I$/i.test(t.trim()));
      const r2Idx = titles.findIndex((t) => /^Bài đọc II$/i.test(t.trim()));
      const resp2Idx = titles.findIndex((t) => /^Xướng đáp II$/i.test(t.trim()));
      const prayerIdx = titles.findIndex((t) => /^Lời nguyện/i.test(t.trim()));

      assert.ok(transIdx >= 0, `${dateISO}: missing transition Xướng đáp`);
      assert.ok(r1Idx > transIdx, `${dateISO}: Bài đọc I must follow transition Xướng đáp`);
      assert.ok(resp1Idx > r1Idx, `${dateISO}: Xướng đáp I must follow Bài đọc I`);
      assert.ok(r2Idx > resp1Idx, `${dateISO}: Bài đọc II must follow Xướng đáp I`);
      assert.ok(resp2Idx > r2Idx, `${dateISO}: Xướng đáp II must follow Bài đọc II`);
      if (prayerIdx >= 0) {
        assert.ok(prayerIdx > resp2Idx, `${dateISO}: Lời nguyện must follow Xướng đáp II`);
      }

      // Check exact content fidelity
      const transText = getAllSectionText(res.sections[transIdx]);
      assert.ok(transText.includes(expected.transitionResponsory!.leader));
      assert.ok(transText.includes(expected.transitionResponsory!.people));

      const r1Sec = res.sections[r1Idx];
      assert.equal(r1Sec.citation, expected.reading1.citation);
      const r1Text = getAllSectionText(r1Sec);
      assert.ok(r1Text.includes(expected.reading1.heading));
      assert.ok(r1Text.includes(expected.reading1.source));
      assert.ok(r1Text.includes(expected.reading1.paragraphs[0]));

      const resp1Text = getAllSectionText(res.sections[resp1Idx]);
      assert.ok(resp1Text.includes(expected.responsory1!.pairs[0].leader));
      assert.ok(resp1Text.includes(expected.responsory1!.pairs[0].people));

      const r2Text = getAllSectionText(res.sections[r2Idx]);
      assert.ok(r2Text.includes(expected.reading2.heading));
      assert.ok(r2Text.includes(expected.reading2.source));
      assert.ok(r2Text.includes(expected.reading2.paragraphs[0]));

      const resp2Text = getAllSectionText(res.sections[resp2Idx]);
      assert.ok(resp2Text.includes(expected.responsory2!.pairs[0].leader));
      assert.ok(resp2Text.includes(expected.responsory2!.pairs[0].people));
    }
  } finally {
    restore();
  }
});

test('lookupOorReadingsEntry supports bySlug & non-Sunday byFixedMmDd fallback, and preserves rubric note outside JSON range', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();

  try {
    const oorJson: OorReadingsViData = await loadOorReadingsVi();

    // Fixed MM-DD lookup for another year (2027-12-22 is Wednesday -> matches 12-22)
    const fixedMatch = lookupOorReadingsEntry(oorJson, {
      dateISO: '2027-12-22',
      dayOfWeek: 3,
      season: 'ADVENT',
    });
    assert.equal(fixedMatch?.reading1.citation, oorJson.byDate['2026-12-22'].reading1.citation);

    // Fixed MM-DD must NOT override a Sunday (e.g. 2027-12-19 is Sunday IV Advent -> matches bySlug advent-sunday-4, not 12-19!)
    const sunMatch = lookupOorReadingsEntry(oorJson, {
      dateISO: '2027-12-19',
      dayOfWeek: 0,
      season: 'ADVENT',
      seasonWeek: 4,
    });
    assert.equal(sunMatch?.feast, oorJson.byDate['2026-12-20'].feast);

    // Outside-range date (e.g. 2026-06-10) returns null and keeps graceful rubric note
    const outsideMatch = lookupOorReadingsEntry(oorJson, {
      dateISO: '2026-06-10',
      dayOfWeek: 3,
      season: 'ORDINARY_2',
    });
    assert.equal(outsideMatch, null);

    // Existing proper with BOTH real Reading I and Reading II must NOT be overwritten
    const existingProper: PdfHourSection[] = [
      { id: 'r1', title: 'Bài đọc I', blocks: [{ type: 'paragraph', text: 'Proper Reading I' }] },
      { id: 'r2', title: 'Bài đọc II', blocks: [{ type: 'paragraph', text: 'Proper Reading II' }] },
      { id: 'pr', title: 'Lời nguyện', blocks: [{ type: 'paragraph', text: 'Proper Collect' }] },
    ];
    const preserved = injectOorReadingsIntoPdfSections(
      existingProper,
      oorJson.byDate['2026-12-22'],
      'test'
    );
    assert.equal(preserved.length, 3);
    assert.equal(preserved[0].blocks[0].text, 'Proper Reading I');
    assert.equal(preserved[1].blocks[0].text, 'Proper Reading II');
  } finally {
    restore();
  }
});

// ============================================================================
// 3. Te Deum Canonical Liturgical Rules, 14 HĐGMVN Paragraphs & Slot Survival
// ============================================================================

test('shouldEnableTeDeumByRubric enforces exact liturgical rules across Advent, Christmas Octave, Epiphany, Memorials & Weekdays', () => {
  // 2026-12-20: 4th Sunday of Advent — GILH §68 enables Te Deum on Advent Sundays
  const dec20 = resolveDay('2026-12-20', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-12-20',
      rankCode: dec20.primaryCelebration.rankCode,
      season: dec20.season,
    }),
    true,
    '2026-12-20 (CN IV Mùa Vọng) MUST show Te Deum per GILH §68'
  );

  // 2026-12-22: Late Advent weekday
  const dec22 = resolveDay('2026-12-22', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-12-22',
      rankCode: dec22.primaryCelebration.rankCode,
      season: dec22.season,
    }),
    false,
    '2026-12-22 (Mùa Vọng) must NOT show Te Deum'
  );

  // 2027-01-02: Memorial of Sts. Basil & Gregory (outside Christmas Octave)
  const jan02 = resolveDay('2027-01-02', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2027-01-02',
      rankCode: jan02.primaryCelebration.rankCode,
      season: jan02.season,
    }),
    false,
    '2027-01-02 (Lễ nhớ ngoài Bát Nhật) must NOT show Te Deum'
  );

  // 2027-01-04: Weekday / Memorial after Epiphany
  const jan04 = resolveDay('2027-01-04', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2027-01-04',
      rankCode: jan04.primaryCelebration.rankCode,
      season: jan04.season,
    }),
    false,
    '2027-01-04 (ngày thường / lễ nhớ sau Hiển Linh) must NOT show Te Deum'
  );

  // Lent Sunday (2026-03-08) must also be false
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-03-08',
      rankCode: 'SUNDAY_ADVENT_LENT_EASTER',
      season: 'LENT',
    }),
    false,
    'Lent Sunday must NOT show Te Deum'
  );

  // MUST BE TRUE:
  // 2026-12-25: Christmas Solemnity
  const dec25 = resolveDay('2026-12-25', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-12-25',
      rankCode: dec25.primaryCelebration.rankCode,
      season: dec25.season,
    }),
    true,
    '2026-12-25 (Lễ Chúa Giáng Sinh) MUST show Te Deum'
  );

  // 2026-12-29: Day 5 within Octave of Christmas
  const dec29 = resolveDay('2026-12-29', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-12-29',
      rankCode: dec29.primaryCelebration.rankCode,
      season: dec29.season,
    }),
    true,
    '2026-12-29 (Tuần Bát Nhật Giáng Sinh) MUST show Te Deum'
  );

  // 2027-01-03: Solemnity of the Epiphany
  const jan03 = resolveDay('2027-01-03', 'CM');
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2027-01-03',
      rankCode: jan03.primaryCelebration.rankCode,
      season: jan03.season,
    }),
    true,
    '2027-01-03 (Lễ Chúa Hiển Linh) MUST show Te Deum'
  );

  // Easter Octave weekday (2026-04-08, Wednesday in Easter Octave)
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-04-08',
      rankCode: 'EASTER_OCTAVE',
      season: 'EASTER',
    }),
    true,
    'Easter Octave weekday MUST show Te Deum'
  );

  // Ordinary Time Sunday (2026-07-12)
  assert.equal(
    shouldEnableTeDeumByRubric({
      dateISO: '2026-07-12',
      rankCode: 'SUNDAY_ORDINARY',
      season: 'ORDINARY_2',
    }),
    true,
    'Ordinary Time Sunday MUST show Te Deum'
  );
});

test('Te Deum injects cleanly with empty cmsActiveSlotIds, has all 14 official HĐGMVN paragraphs, sits between Xướng đáp II and Lời nguyện, and survives enforceStrictHourSlotUniqueness', () => {
  const oorJson = JSON.parse(
    fs.readFileSync(path.join(PUBLIC_ROOT, 'data/kpv-book/oor-readings-vi.json'), 'utf8')
  ) as OorReadingsViData;

  assert.equal(CANONICAL_TE_DEUM_SECTION.titleByLang.vi, 'Thánh thi “Lạy Thiên Chúa” (Te Deum)');
  assert.equal(CANONICAL_TE_DEUM_PARAGRAPHS_VI.length, 14);
  assert.deepEqual([...CANONICAL_TE_DEUM_PARAGRAPHS_VI], oorJson.teDeum?.paragraphs);

  const baseOor: HourSectionItem[] = [
    {
      id: 'oor-hymn',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [{ type: 'verse', lines: ['Lạy Đấng cứu chuộc muôn dân'] }] },
    },
    {
      id: 'oor-resp2',
      titleByLang: { vi: 'Xướng đáp II' },
      blocksByLang: { vi: [{ type: 'response', leader: 'X', people: 'Đ' }] },
    },
    {
      id: 'oor-prayer',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lạy Chúa...' }] },
    },
  ];

  // Empty CMS overrides (built-in data mode) with defaultTeDeumEnabled = true
  const resolvedOn = resolveHourSlotsWithInheritance({
    hourType: 'OFFICE_OF_READINGS',
    lang: 'vi',
    layersTopToBottom: [],
    defaultTeDeumEnabled: true,
  });
  const assembledOn = applyResolvedSlotsToHourSections({
    baseSections: baseOor,
    resolvedSlots: resolvedOn,
    cmsActiveSlotIds: new Set<LiturgicalSlotId>(),
    hourType: 'OFFICE_OF_READINGS',
    lang: 'vi',
  });

  // Must survive enforceStrictHourSlotUniqueness alongside the opening Thánh thi
  const afterStrict = enforceStrictHourSlotUniqueness(assembledOn.sections, 'OFFICE_OF_READINGS');
  assert.equal(afterStrict.length, 4);
  assert.equal(afterStrict[0].id, 'oor-hymn');
  assert.equal(afterStrict[1].id, 'oor-resp2');
  assert.equal(afterStrict[2].id, 'canonical-te-deum');
  assert.equal(afterStrict[2].blocksByLang.vi.length, 14);
  assert.equal(afterStrict[3].id, 'oor-prayer');

  // Empty CMS overrides with defaultTeDeumEnabled = false -> must NOT insert Te Deum
  const resolvedOff = resolveHourSlotsWithInheritance({
    hourType: 'OFFICE_OF_READINGS',
    lang: 'vi',
    layersTopToBottom: [],
    defaultTeDeumEnabled: false,
  });
  const assembledOff = applyResolvedSlotsToHourSections({
    baseSections: baseOor,
    resolvedSlots: resolvedOff,
    cmsActiveSlotIds: new Set<LiturgicalSlotId>(),
    hourType: 'OFFICE_OF_READINGS',
    lang: 'vi',
  });
  assert.equal(assembledOff.sections.some((s) => s.id === 'canonical-te-deum'), false);
});

test('Preservation guardrails — DATA_SCHEMA_VERSION bumped to 2026.12.28.1 and BRANCH_MIGRATION_SCHEMA_VERSION untouched', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});

test('Vietnamese Invitatory UI labels use "Thánh vịnh giáo đầu" / "Mở lại Thánh vịnh giáo đầu" while English keeps "Invitatory"', () => {
  // 1. Toggle button labels (VI vs EN)
  const viLabels = getInvitatoryToggleLabels('vi');
  assert.equal(viLabels.restoreLabel, 'Mở lại Thánh vịnh giáo đầu');
  assert.equal(viLabels.skipLabel, 'Thu gọn / Bỏ qua nếu đã đọc');

  const enLabels = getInvitatoryToggleLabels('en');
  assert.equal(enLabels.restoreLabel, 'Show Invitatory');
  assert.equal(enLabels.skipLabel, 'Skip if already prayed');

  // 2. i18n dictionary labels
  assert.equal(UI_LABELS.vi.invitatorySelectLabel, 'Chọn Thánh vịnh giáo đầu:');
  assert.equal(UI_LABELS.en.invitatorySelectLabel, 'Invitatory Psalm:');

  // 3. No stale "Kinh Mời Gọi" in Vietnamese UI components / i18n
  const srcRoot = path.resolve(process.cwd(), 'src');
  const uiFiles = [
    'components/liturgy/LiturgyWorkspace.tsx',
    'components/liturgy/InvitatoryPsalmSelector.tsx',
    'components/admin/SlotBasedLiturgyEditor.tsx',
    'lib/i18n.ts',
  ];
  for (const rel of uiFiles) {
    const content = fs.readFileSync(path.join(srcRoot, rel), 'utf8');
    assert.equal(
      /kinh\s+mời\s+gọi/i.test(content),
      false,
      `${rel} must not contain stale "Kinh Mời Gọi" label`
    );
  }

  const selectorSrc = fs.readFileSync(
    path.join(srcRoot, 'components/liturgy/InvitatoryPsalmSelector.tsx'),
    'utf8'
  );
  assert.ok(selectorSrc.includes("vi: 'THÁNH VỊNH GIÁO ĐẦU'"));
  assert.ok(selectorSrc.includes("en: 'INVITATORY PSALM'"));
});

