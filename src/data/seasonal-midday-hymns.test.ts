import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { resolveVerbatimPdfHourSections } from '../lib/kpv-book-loader';
import {
  ADVENT_MIDDAY_HYMN_STANZAS,
  CHRISTMAS_MIDDAY_HYMN_STANZAS,
  EASTER_MIDDAY_HYMN_STANZAS,
  LENT_MIDDAY_HYMN_STANZAS,
  applyMiddaySupplementsToHourItems,
  applySeasonalMiddayHymnPriorityToPdfSections,
  resolveMiddayHymnForSeason,
  type MiddayHourKey,
} from './hour-supplements';
import { DATA_SCHEMA_VERSION } from '../services/data-schema-version';
import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';

const MIDDAY_HOURS: readonly MiddayHourKey[] = [
  'MIDDAY_TERCE',
  'MIDDAY_SEXT',
  'MIDDAY_NONE',
];

const ORDINARY_MIDDAY_OPENINGS = [
  'Lúc này đây, lạy Thần Linh cực thánh',
  'Ngày tới lúc thật huy hoàng rực rỡ',
  'Lạy Thiên Chúa, Đấng thường hằng bất biến',
];

const EXPECTED_ADVENT_MIDDAY_VERBATIM = [
  'Vòng luân chuyển thời gian tuyệt mỹ',
  'Nâng lời thơ hoan hỷ vang vang,',
  'Giờ đây mừng hát nhịp nhàng',
  'Ba Ngôi diễm phúc toàn năng thường tồn.',
  'Xin gìn giữ đoàn con muôn thuở',
  'Nên đền đài của Chúa Thánh Linh:',
  'Xưa kia Người đổ ân tình',
  'Xuống trên toàn thể môn sinh hợp đoàn.',
  'Đây là lúc thời gian diễn biến',
  'Hoá Công còn tô điểm thêm tươi,',
  'Huy hoàng một giải đất trời,',
  'Ấy là phần thưởng cho đời mai sau.',
  'Dâng Thánh Phụ tối cao hằng hữu,',
  'Cùng Chúa Con, Đấng cứu gian trần,',
  'Thánh Thần, mạch suối hồng ân,',
  'Muôn lời ca tụng, thần dân chúc mừng.',
];

function extractSectionViText(sections: HourSectionItem[]): string {
  return sections
    .flatMap((s) =>
      (s.blocksByLang.vi ?? []).map((b) => b.text ?? b.lines?.join('\n') ?? '')
    )
    .join('\n');
}

function findHymnSection(sections: HourSectionItem[]): HourSectionItem | undefined {
  return sections.find((s) =>
    /^thánh thi/i.test((s.titleByLang?.vi ?? '').trim())
  );
}

function installLocalKpvFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const cleaned = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    if (cleaned.startsWith('/data/kpv-book/')) {
      const filePath = path.resolve(process.cwd(), 'public', cleaned.slice(1));
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        return new Response(content, {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not found', { status: 404 });
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

test('DATA_SCHEMA_VERSION is bumped to 2026.12.21.3', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.21.3');
});

test('Late Advent Midday (17/12–24/12) uses verbatim Advent Hymn while Early Advent (<17/12) uses standard KPV Midday Hymns', async () => {
  const restoreFetch = installLocalKpvFetchMock();
  try {
    const lateAdventDates = [
      { dateISO: '2026-12-17', label: 'Thursday 17/12/2026 (Late Advent)' },
      { dateISO: '2026-12-18', label: 'Friday 18/12/2026 (Late Advent)' },
      { dateISO: '2026-12-20', label: 'Sunday IV of Advent 20/12/2026' },
      { dateISO: '2026-12-24', label: 'Thursday 24/12/2026 (Late Advent)' },
    ];

    for (const { dateISO, label } of lateAdventDates) {
      for (const hour of MIDDAY_HOURS) {
        const resolvedDay = resolveLiturgicalDay({
          instant: new Date(`${dateISO}T12:00:00+07:00`),
          ianaTimezone: 'Asia/Ho_Chi_Minh',
          branchCode: 'CM',
          celebrations: [],
          branchOverrides: [],
          ranks: {},
          languageCode: 'vi',
        });
        assert.equal(resolvedDay.season, 'ADVENT', `${label} must resolve to ADVENT`);

        const pdfRes = await resolveVerbatimPdfHourSections({
          resolvedDay,
          activeHour: hour,
          isSeasonalOption: true,
        });
        assert.ok(pdfRes && pdfRes.sections.length > 0, `${label} ${hour} must resolve sections`);

        const supplemented = applyMiddaySupplementsToHourItems(
          pdfRes.sections,
          hour,
          resolvedDay.season,
          dateISO
        );
        const hymnSection = findHymnSection(supplemented);
        assert.ok(hymnSection, `${label} ${hour} must include a Thánh thi section`);

        const hymnLines = (hymnSection.blocksByLang.vi ?? []).flatMap((b) => b.lines ?? []);
        assert.deepEqual(
          hymnLines,
          EXPECTED_ADVENT_MIDDAY_VERBATIM,
          `${label} ${hour} must match the exact 4-stanza verbatim Advent Midday hymn`
        );

        const fullText = extractSectionViText(supplemented);
        for (const ordinaryOpening of ORDINARY_MIDDAY_OPENINGS) {
          assert.equal(
            fullText.includes(ordinaryOpening),
            false,
            `${label} ${hour} must NEVER leak Ordinary Time Midday hymn ("${ordinaryOpening}")`
          );
        }
      }
    }

    const expectedStandardByHour: Record<MiddayHourKey, string> = {
      MIDDAY_TERCE: 'Lúc này đây, lạy Thần Linh cực thánh,',
      MIDDAY_SEXT: 'Ngày tới lúc thật huy hoàng rực rỡ,',
      MIDDAY_NONE: 'Lạy Thiên Chúa, Đấng thường hằng bất biến,',
    };

    for (const { dateISO, label } of [
      { dateISO: '2026-12-06', label: 'Sunday II of Advent 06/12/2026' },
      { dateISO: '2026-12-13', label: 'Sunday III of Advent 13/12/2026' },
      { dateISO: '2026-12-15', label: 'Tuesday Week III of Advent 15/12/2026' },
    ]) {
      for (const hour of MIDDAY_HOURS) {
        const resolvedDay = resolveLiturgicalDay({
          instant: new Date(`${dateISO}T12:00:00+07:00`),
          ianaTimezone: 'Asia/Ho_Chi_Minh',
          branchCode: 'CM',
          celebrations: [],
          branchOverrides: [],
          ranks: {},
          languageCode: 'vi',
        });
        const pdfRes = await resolveVerbatimPdfHourSections({
          resolvedDay,
          activeHour: hour,
          isSeasonalOption: true,
        });
        assert.ok(pdfRes && pdfRes.sections.length > 0);
        const supplemented = applyMiddaySupplementsToHourItems(
          pdfRes.sections,
          hour,
          resolvedDay.season,
          dateISO
        );
        const hymnSection = findHymnSection(supplemented);
        assert.ok(hymnSection);
        const hymnText = (hymnSection.blocksByLang.vi ?? [])
          .flatMap((b) => b.lines ?? [b.text ?? ''])
          .join('\n');
        assert.ok(
          hymnText.includes(expectedStandardByHour[hour]),
          `${label} ${hour} must use standard KPV Midday hymn`
        );
        assert.equal(
          hymnText.includes(ADVENT_MIDDAY_HYMN_STANZAS[0][0]),
          false,
          `${label} ${hour} (Early Advent) must NOT use Late Advent hymn`
        );
      }
    }
  } finally {
    restoreFetch();
  }
});

test('Christmas uses standard KPV Midday hymns while Lent and Easter enforce seasonal hymns', async () => {
  const restoreFetch = installLocalKpvFetchMock();
  try {
    const expectedStandardByHour: Record<MiddayHourKey, string> = {
      MIDDAY_TERCE: 'Lúc này đây, lạy Thần Linh cực thánh,',
      MIDDAY_SEXT: 'Ngày tới lúc thật huy hoàng rực rỡ,',
      MIDDAY_NONE: 'Lạy Thiên Chúa, Đấng thường hằng bất biến,',
    };

    for (const { dateISO, label } of [
      { dateISO: '2026-12-25', label: 'Christmas Day 25/12/2026' },
      { dateISO: '2026-12-29', label: 'Christmas Octave 29/12/2026' },
      { dateISO: '2027-01-01', label: 'Mary Mother of God 01/01/2027' },
      { dateISO: '2027-01-03', label: 'Epiphany 03/01/2027' },
    ]) {
      for (const hour of MIDDAY_HOURS) {
        const resolvedDay = resolveLiturgicalDay({
          instant: new Date(`${dateISO}T12:00:00+07:00`),
          ianaTimezone: 'Asia/Ho_Chi_Minh',
          branchCode: 'CM',
          celebrations: [],
          branchOverrides: [],
          ranks: {},
          languageCode: 'vi',
        });
        assert.equal(resolvedDay.season, 'CHRISTMAS');
        const pdfRes = await resolveVerbatimPdfHourSections({
          resolvedDay,
          activeHour: hour,
          isSeasonalOption: true,
        });
        assert.ok(pdfRes && pdfRes.sections.length > 0);
        const supplemented = applyMiddaySupplementsToHourItems(
          pdfRes.sections,
          hour,
          resolvedDay.season,
          dateISO
        );
        const hymnSection = findHymnSection(supplemented);
        assert.ok(hymnSection, `${label} ${hour} must have a Thánh thi section`);
        const hymnText = (hymnSection.blocksByLang.vi ?? [])
          .flatMap((b) => b.lines ?? [b.text ?? ''])
          .join('\n');
        assert.ok(
          hymnText.includes(expectedStandardByHour[hour]),
          `${label} ${hour} must use standard KPV Midday hymn`
        );
        assert.equal(hymnText.includes(ADVENT_MIDDAY_HYMN_STANZAS[0][0]), false);
        assert.equal(hymnText.includes(CHRISTMAS_MIDDAY_HYMN_STANZAS[0][0]), false);
      }
    }

    const seasonalCases: Array<{
      dateISO: string;
      expectedSeason: 'LENT' | 'EASTER';
      expectedOpening: string;
      expectedEnding: string;
      label: string;
    }> = [
      {
        dateISO: '2026-02-18',
        expectedSeason: 'LENT',
        expectedOpening: LENT_MIDDAY_HYMN_STANZAS[0][0],
        expectedEnding: LENT_MIDDAY_HYMN_STANZAS[3][3],
        label: 'Ash Wednesday 18/02/2026',
      },
      {
        dateISO: '2026-03-04',
        expectedSeason: 'LENT',
        expectedOpening: LENT_MIDDAY_HYMN_STANZAS[0][0],
        expectedEnding: LENT_MIDDAY_HYMN_STANZAS[3][3],
        label: 'Lent Weekday 04/03/2026',
      },
      {
        dateISO: '2026-04-05',
        expectedSeason: 'EASTER',
        expectedOpening: EASTER_MIDDAY_HYMN_STANZAS[0][0],
        expectedEnding: EASTER_MIDDAY_HYMN_STANZAS[3][3],
        label: 'Easter Sunday 05/04/2026',
      },
      {
        dateISO: '2026-04-15',
        expectedSeason: 'EASTER',
        expectedOpening: EASTER_MIDDAY_HYMN_STANZAS[0][0],
        expectedEnding: EASTER_MIDDAY_HYMN_STANZAS[3][3],
        label: 'Easter Week 2 15/04/2026',
      },
    ];

    for (const tc of seasonalCases) {
      for (const hour of MIDDAY_HOURS) {
        const resolvedDay = resolveLiturgicalDay({
          instant: new Date(`${tc.dateISO}T12:00:00+07:00`),
          ianaTimezone: 'Asia/Ho_Chi_Minh',
          branchCode: 'CM',
          celebrations: [],
          branchOverrides: [],
          ranks: {},
          languageCode: 'vi',
        });
        assert.equal(resolvedDay.season, tc.expectedSeason, `${tc.label} must be ${tc.expectedSeason}`);

        const pdfRes = await resolveVerbatimPdfHourSections({
          resolvedDay,
          activeHour: hour,
          isSeasonalOption: true,
        });
        assert.ok(pdfRes && pdfRes.sections.length > 0, `${tc.label} ${hour} must resolve`);

        const supplemented = applyMiddaySupplementsToHourItems(
          pdfRes.sections,
          hour,
          resolvedDay.season,
          tc.dateISO
        );
        const hymnSection = findHymnSection(supplemented);
        assert.ok(hymnSection, `${tc.label} ${hour} must have a Thánh thi section`);

        const hymnText = (hymnSection.blocksByLang.vi ?? [])
          .flatMap((b) => b.lines ?? [b.text ?? ''])
          .join('\n');
        assert.ok(
          hymnText.includes(tc.expectedOpening),
          `${tc.label} ${hour} must include seasonal opening "${tc.expectedOpening}", got:\n${hymnText}`
        );
        assert.ok(
          hymnText.includes(tc.expectedEnding),
          `${tc.label} ${hour} must include seasonal ending "${tc.expectedEnding}"`
        );

        const fullText = extractSectionViText(supplemented);
        for (const ordinaryOpening of ORDINARY_MIDDAY_OPENINGS) {
          assert.equal(
            fullText.includes(ordinaryOpening),
            false,
            `${tc.label} ${hour} must NEVER leak Ordinary Time hymn "${ordinaryOpening}"`
          );
        }
      }
    }
  } finally {
    restoreFetch();
  }
});

test('Ordinary Time Midday hours retain their distinct Terce, Sext, and None default hymns (Priority 3)', async () => {
  const restoreFetch = installLocalKpvFetchMock();
  try {
    const expectedByHour: Record<MiddayHourKey, string> = {
      MIDDAY_TERCE: 'Lúc này đây, lạy Thần Linh cực thánh,',
      MIDDAY_SEXT: 'Ngày tới lúc thật huy hoàng rực rỡ,',
      MIDDAY_NONE: 'Lạy Thiên Chúa, Đấng thường hằng bất biến,',
    };

    for (const hour of MIDDAY_HOURS) {
      const resolvedDay = resolveLiturgicalDay({
        instant: new Date('2026-07-15T12:00:00+07:00'),
        ianaTimezone: 'Asia/Ho_Chi_Minh',
        branchCode: 'CM',
        celebrations: [],
        branchOverrides: [],
        ranks: {},
        languageCode: 'vi',
      });
      assert.equal(resolvedDay.season, 'ORDINARY_2');

      const pdfRes = await resolveVerbatimPdfHourSections({
        resolvedDay,
        activeHour: hour,
        isSeasonalOption: true,
      });
      assert.ok(pdfRes && pdfRes.sections.length > 0, `Ordinary Time ${hour} must resolve`);

      const supplemented = applyMiddaySupplementsToHourItems(
        pdfRes.sections,
        hour,
        resolvedDay.season
      );
      const hymnSection = findHymnSection(supplemented);
      assert.ok(hymnSection, `Ordinary Time ${hour} must have a Thánh thi section`);

      const hymnLines = (hymnSection.blocksByLang.vi ?? []).flatMap((b) => b.lines ?? []);
      assert.equal(
        hymnLines[0],
        expectedByHour[hour],
        `Ordinary Time ${hour} must retain its default hymn opening`
      );
    }
  } finally {
    restoreFetch();
  }
});

test('GILH 3-Tier Midday Hymn Priority preserves Priority 1 proper Solemnity hymn and upgrades leaked Ordinary Time hymns in special seasons', () => {
  const pentecostTerceBlocks: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: [
        'Thánh Thần ngự xuống oai phong',
        'Khi xưa chiếu tỏa giữa phòng các ông,',
        'Nay xin rọi sáng cõi lòng',
        'Cho đoàn con cái một lòng mến yêu.',
      ],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      stanza: 2,
      lines: [
        'Khơi nguồn sức sống diệu huyền,',
        'Đốt lên ngọn lửa đức tin sáng ngời,',
        'Để lời chứng giữa cuộc đời',
        'Vang lên danh Chúa khắp nơi địa cầu.',
      ],
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 3,
      lines: [
        'Tạ ơn Thiên Chúa Ba Ngôi,',
        'Chúa Cha, Thánh Tử cùng Ngôi Thánh Thần,',
        'Muôn đời hiển trị muôn dân,',
        'Hồng ân tuôn đổ xa gần ngợi ca.',
      ],
    },
  ];

  // Priority 1: Proper Solemnity hymn in PDF sections must NOT be overwritten by Easter seasonal hymn
  const pdfPriority1 = applySeasonalMiddayHymnPriorityToPdfSections(
    [
      {
        id: 'pentecost-hymn',
        title: 'Thánh thi · Giờ Ba',
        blocks: pentecostTerceBlocks,
      },
    ],
    'MIDDAY_TERCE',
    'EASTER'
  );
  assert.equal(
    pdfPriority1[0].blocks[0].lines?.[0],
    'Thánh Thần ngự xuống oai phong',
    'Priority 1 proper Solemnity hymn must be preserved in PDF pipeline'
  );

  // Priority 1 in HourSectionItem pipeline
  const itemPriority1 = applyMiddaySupplementsToHourItems(
    [
      {
        id: 'pentecost-hymn',
        titleByLang: { vi: 'Thánh thi · Giờ Ba' },
        blocksByLang: { vi: pentecostTerceBlocks },
      },
    ],
    'MIDDAY_TERCE',
    'EASTER'
  );
  const keptHymn = findHymnSection(itemPriority1);
  assert.equal(
    keptHymn?.blocksByLang.vi?.[0]?.lines?.[0],
    'Thánh Thần ngự xuống oai phong',
    'Priority 1 proper Solemnity hymn must be preserved in HourSectionItem pipeline'
  );

  // Priority 2: Leaked Ordinary Time Sext hymn during Late ADVENT (17/12–24/12) must be replaced by Advent seasonal hymn
  const leakedOrdinarySext = resolveMiddayHymnForSeason('MIDDAY_SEXT', 'ORDINARY_2');
  const upgradedPdf = applySeasonalMiddayHymnPriorityToPdfSections(
    [
      {
        id: 'leaked-sext-hymn',
        title: 'Thánh thi · Giờ Sáu',
        blocks: leakedOrdinarySext.blocksVi,
      },
    ],
    'MIDDAY_SEXT',
    'ADVENT',
    '2026-12-18'
  );
  assert.equal(
    upgradedPdf[0].blocks[0].lines?.[0],
    'Vòng luân chuyển thời gian tuyệt mỹ',
    'Priority 2 must replace leaked Ordinary Time Sext hymn with Late Advent seasonal hymn'
  );

  // Priority 2: Corrupt antiphon-only hymn block during LENT must be replaced by Lent seasonal hymn
  const corruptLentBlocks: StructuredLiturgyBlock[] = [
    { type: 'antiphon', text: 'ĐC: Hãy ăn năn sám hối.' },
  ];
  const upgradedLent = applySeasonalMiddayHymnPriorityToPdfSections(
    [
      {
        id: 'corrupt-lent-hymn',
        title: 'Thánh thi · Giờ Chín',
        blocks: corruptLentBlocks,
      },
    ],
    'MIDDAY_NONE',
    'LENT'
  );
  assert.equal(
    upgradedLent[0].blocks[0].lines?.[0],
    'Trưa hôm ấy chịu khổ hình thập tự,',
    'Priority 2 must replace corrupt antiphon-only hymn block with Lent seasonal hymn'
  );
});
