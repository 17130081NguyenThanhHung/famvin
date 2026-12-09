import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareSaintsByCalendarDate,
  extractKeywordExcerpt,
  filterAdminBooks,
  filterAdminHourSlots,
  filterAdminProvinces,
  filterAndSortAdminCelebrations,
  filterAndSortAdminPrayers,
  filterAndSortAdminSaints,
  filterAndSortAdminSuperiors,
  filterAndSortHeritageSaints,
  formatSaintFeastDate,
  groupSaintsByFeastMonth,
  normalizeViKeyword,
  parseFeastDateParts,
  tokenizeKeywordQuery,
} from './admin-advanced-filter';
import type {
  GlobalProvinceItem,
  LibraryBook,
  SaintProfile,
  SuperiorGeneralProfile,
  VincentianPrayerItem,
} from '../types/heritage';
import type {
  CelebrationRecord,
  HourSlotOverridesBundle,
  LiturgicalSlotId,
} from '../types/liturgy';
import {
  getApplicableSlotsForHour,
  resolveHourSlotsWithInheritance,
} from './liturgical-slot-inheritance';

test('normalizeViKeyword handles Vietnamese diacritics and đ/Đ accurately', () => {
  assert.equal(normalizeViKeyword('Đức Mẹ Vô Nhiễm Nguyên Tội'), 'duc me vo nhiem nguyen toi');
  assert.equal(normalizeViKeyword('Thánh Vinh Sơn Phaolô — Đấng Sáng Lập'), 'thanh vinh son phaolo — dang sang lap');
  assert.equal(normalizeViKeyword('  Bề Trên Tổng Quyền  '), 'be tren tong quyen');
});

test('tokenizeKeywordQuery supports multi-token queries and quoted phrases', () => {
  assert.deepEqual(tokenizeKeywordQuery('vinh son 27/09'), ['vinh', 'son', '27/09']);
  assert.deepEqual(tokenizeKeywordQuery('"Đức Mẹ" 8/12'), ['duc me', '8/12']);
  assert.deepEqual(tokenizeKeywordQuery('   '), []);
});

test('extractKeywordExcerpt strips HTML tags and returns clean snippet around matching keyword', () => {
  const html =
    '<p><strong>Thánh Vinh Sơn Phaolô</strong> sinh tại <em>Pouy</em>, nước Pháp, đã lập Tu Hội Truyền Giáo để phục vụ người nghèo.</p>';
  const excerpt = extractKeywordExcerpt(html, 'truyen giao', 80);
  assert.ok(excerpt && excerpt.includes('Truyền Giáo'));
  assert.equal(excerpt.includes('<strong>'), false);
  // HTML tag names themselves must not falsely match
  assert.equal(extractKeywordExcerpt(html, 'strong'), null);
});

const SAMPLE_SAINTS: SaintProfile[] = [
  {
    id: 'st-vincent',
    slug: 'st-vincent',
    canonizationRank: 'SAINT',
    branchCode: 'CM',
    countryCode: 'FR',
    feastMonth: 9,
    feastDay: 27,
    portraitUrl: '/assets/vdp.jpg',
    translations: {
      vi: {
        fullName: 'Thánh Vinh Sơn Phaolô',
        religiousTitle: 'Linh mục · Đấng Sáng Lập',
        countryName: 'Pháp',
        famousQuote: 'Đức ái phải sáng tạo đến vô cùng.',
        shortBio: 'Người cha của người nghèo.',
        fullBiography:
          '<p>Ngài thành lập Tu Hội Truyền Giáo năm 1625 tại Paris để rao giảng Tin Mừng cho người nghèo vùng nông thôn và đào tạo các linh mục thánh thiện.</p><p>Cùng với Thánh nữ Louise de Marillac, ngài lập Tu Hội Nữ Tử Bác Ái năm 1633 để phục vụ bệnh nhân và trẻ mồ côi.</p>',
      },
      en: {
        fullName: 'Saint Vincent de Paul',
        religiousTitle: 'Priest · Founder',
        countryName: 'France',
        famousQuote: 'Love is inventive to infinity.',
        shortBio: 'Father of the poor.',
        fullBiography: 'Founder of the Congregation of the Mission.',
      },
    },
  },
  {
    id: 'st-louise',
    slug: 'st-louise',
    canonizationRank: 'SAINT',
    branchCode: 'DC',
    countryCode: 'FR',
    feastMonth: 5,
    feastDay: 9,
    portraitUrl: '',
    translations: {
      vi: {
        fullName: 'Thánh nữ Louise de Marillac',
        religiousTitle: 'Đồng sáng lập Nữ Tử Bác Ái',
        countryName: 'Pháp',
        famousQuote: 'Yêu thương người nghèo là yêu chính Đức Kitô.',
        shortBio: 'Đấng đồng sáng lập Nữ Tử Bác Ái.',
        fullBiography: 'Tiểu sử ngắn.',
      },
    },
  },
  {
    id: 'bl-ozanam',
    slug: 'bl-ozanam',
    canonizationRank: 'BLESSED',
    branchCode: 'SSVP',
    countryCode: 'FR',
    feastMonth: 9,
    feastDay: 9,
    portraitUrl: '/assets/ozanam.jpg',
    translations: {
      vi: {
        fullName: 'Chân phước Frédéric Ozanam',
        religiousTitle: 'Giáo dân · Sáng lập Hội Bác Ái Vinh Sơn',
        countryName: 'Pháp',
        famousQuote: 'Hãy đi đến với người nghèo.',
        shortBio: 'Giáo sư đại học Sorbonne.',
        fullBiography:
          'Ngài là giáo sư văn chương tại đại học Sorbonne và đã quy tụ các sinh viên Công giáo trẻ tuổi để sống bác ái cụ thể giữa lòng Paris thế kỷ XIX.\n\nHội Bác Ái Thánh Vinh Sơn (SSVP) do ngài sáng lập ngày nay hiện diện tại hơn 150 quốc gia trên toàn thế giới.',
      },
    },
  },
];

test('filterAndSortAdminSaints supports diacritic-insensitive multi-token search, date variants, HTML bio, month & sort', () => {
  // Multi-token across name + date variant (9/5 matches 09/05)
  const louiseMatch = filterAndSortAdminSaints(SAMPLE_SAINTS, { query: 'louise 9/5' });
  assert.deepEqual(
    louiseMatch.map((s) => s.id),
    ['st-louise']
  );

  // Searches inside rich HTML biography without matching HTML tags
  const parisMatch = filterAndSortAdminSaints(SAMPLE_SAINTS, { query: 'nong thon 1625' });
  assert.deepEqual(
    parisMatch.map((s) => s.id),
    ['st-vincent']
  );
  const tagNoise = filterAndSortAdminSaints(SAMPLE_SAINTS, { query: 'strong' });
  assert.equal(tagNoise.length, 0);

  // Month filter + quality COMPLETE
  const septComplete = filterAndSortAdminSaints(SAMPLE_SAINTS, {
    feastMonth: 9,
    qualityFilter: 'COMPLETE',
  });
  assert.deepEqual(
    septComplete.map((s) => s.id),
    ['bl-ozanam', 'st-vincent']
  );

  // Sort NEEDS_ATTENTION puts saint missing portrait & bio first
  const attention = filterAndSortAdminSaints(SAMPLE_SAINTS, { sortBy: 'NEEDS_ATTENTION' });
  assert.equal(attention[0].id, 'st-louise');
});

test('filterAndSortAdminSuperiors matches Roman numerals, ordinal, birthplace, and portrait status', () => {
  const superiors: SuperiorGeneralProfile[] = [
    {
      id: 'sg-01',
      orderNumber: 1,
      termStartYear: 1625,
      termEndYear: 1660,
      isCurrent: false,
      nationalityCode: 'FR',
      portraitUrl: '/assets/sg1.jpg',
      generalAssemblies: [],
      translations: {
        vi: {
          fullName: 'Thánh Vinh Sơn Phaolô',
          birthPlace: 'Pouy, Pháp',
          education: 'Đại học Toulouse',
          summaryBio: 'Đấng Sáng lập Tu Hội Truyền Giáo.',
          pastoralLetters: [],
        },
      },
    },
    {
      id: 'sg-25',
      orderNumber: 25,
      termStartYear: 2016,
      termEndYear: null,
      isCurrent: true,
      nationalityCode: 'SI',
      generalAssemblies: [],
      translations: {
        vi: {
          fullName: 'Cha Tomaž Mavrič, CM',
          birthPlace: 'Buenos Aires, Argentina',
          education: 'Thần học',
          summaryBio: 'Đương kim Bề Trên Tổng Quyền đời thứ 25.',
          pastoralLetters: [],
        },
      },
    },
  ];

  const byRoman = filterAndSortAdminSuperiors(superiors, { query: 'xxv argentina' });
  assert.deepEqual(
    byRoman.map((s) => s.id),
    ['sg-25']
  );

  const missingPortrait = filterAndSortAdminSuperiors(superiors, {
    qualityFilter: 'MISSING_PORTRAIT',
  });
  assert.deepEqual(
    missingPortrait.map((s) => s.id),
    ['sg-25']
  );

  const desc = filterAndSortAdminSuperiors(superiors, { sortBy: 'ORDER_DESC' });
  assert.deepEqual(
    desc.map((s) => s.id),
    ['sg-25', 'sg-01']
  );
});

test('filterAdminBooks and filterAdminProvinces perform diacritic-insensitive keyword filtering', () => {
  const books: LibraryBook[] = [
    {
      id: 'b1',
      slug: 'b1',
      category: 'SPIRITUALITY',
      publicationYear: 1658,
      translations: {
        vi: {
          title: 'Luật Chung Tu Hội Truyền Giáo',
          subtitle: 'Quy tắc nền tảng',
          authorDisplay: 'Thánh Vinh Sơn Phaolô',
          description: 'Năm nhân đức đặc thù.',
        },
      },
      chapters: [
        {
          id: 'c1',
          chapterNumber: 1,
          chapterCode: 'Chương I',
          translations: { vi: { title: 'Mục đích của Tu Hội', contentMarkdown: '' } },
        },
      ],
    },
  ];

  assert.equal(filterAdminBooks(books, 'luat chung muc dich').length, 1);
  assert.equal(filterAdminBooks(books, 'khong ton tai').length, 0);

  const provinces: GlobalProvinceItem[] = [
    {
      id: 'p1',
      conferenceCode: 'ASPAC',
      branchCode: 'CM',
      provinceType: 'PROVINCE',
      countries: ['Việt Nam'],
      headquartersCity: 'Đà Lạt',
      address: '',
      lat: 11.9,
      lng: 108.4,
      websiteUrl: 'https://cmglobal.org',
      translations: {
        vi: {
          name: 'Tỉnh Dòng Việt Nam',
          ministryFields: 'Truyền giáo vùng cao nguyên',
        },
      },
    },
  ];

  assert.equal(filterAdminProvinces(provinces, { query: 'da lat cao nguyen' }).length, 1);
  assert.equal(filterAdminProvinces(provinces, { query: 'da lat', conference: 'CEVIM' }).length, 0);
});

test('filterAndSortAdminPrayers searches titles, rubrics, and prayer body text across languages', () => {
  const prayers: VincentianPrayerItem[] = [
    {
      id: 'pr-1',
      slug: 'kinh-vinh-son',
      category: 'DAILY_PRAYER',
      translations: {
        vi: {
          title: 'Kinh Kính Thánh Vinh Sơn',
          rubricInstruction: 'Đọc vào ngày 27 hằng tháng',
          blocks: [{ type: 'paragraph', text: '<p>Lạy Thánh Vinh Sơn, vị tông đồ của đức ái.</p>' }],
        },
      },
    },
    {
      id: 'pr-2',
      slug: 'kinh-anh-phep-la',
      category: 'MIRACULOUS_MEDAL_NOVENA',
      translations: {
        vi: {
          title: 'Kinh Đức Mẹ Ảnh Phép Lạ',
          blocks: [{ type: 'paragraph', text: 'Lạy Mẹ Maria vô nhiễm nguyên tội, xin cầu cho chúng con.' }],
        },
      },
    },
  ];

  const byBody = filterAndSortAdminPrayers(prayers, { query: 'tong do duc ai' });
  assert.deepEqual(
    byBody.map((p) => p.id),
    ['pr-1']
  );

  const byCategory = filterAndSortAdminPrayers(prayers, { category: 'MIRACULOUS_MEDAL_NOVENA' });
  assert.deepEqual(
    byCategory.map((p) => p.id),
    ['pr-2']
  );
});

test('filterAndSortAdminCelebrations supports multi-token keyword, rank, override status, month & custom slot text', () => {
  const celebrations: CelebrationRecord[] = [
    {
      id: 'cel-immaculate',
      slug: 'immaculate-conception',
      calendarScope: 'GENERAL_ROMAN',
      celebrationType: 'FIXED_DATE',
      fixedMonth: 12,
      fixedDay: 8,
      baseRankCode: 'SOLEMNITY_GENERAL',
      liturgicalColor: 'WHITE',
      linkedSaintIds: [],
      translations: {
        vi: { title: 'Đức Mẹ Vô Nhiễm Nguyên Tội', subtitle: 'Lễ Trọng kính Đức Trinh Nữ Maria' },
        en: { title: 'Immaculate Conception of the Blessed Virgin Mary' },
      },
    },
    {
      id: 'cel-vincent',
      slug: 'st-vincent-de-paul',
      calendarScope: 'VINCENTIAN_FAMILY',
      celebrationType: 'FIXED_DATE',
      fixedMonth: 9,
      fixedDay: 27,
      baseRankCode: 'SOLEMNITY_PROPER',
      liturgicalColor: 'WHITE',
      linkedSaintIds: [],
      translations: {
        vi: { title: 'Thánh Vinh Sơn Phaolô, linh mục' },
        en: { title: 'Saint Vincent de Paul, Priest' },
      },
    },
    {
      id: 'cel-catherine',
      slug: 'st-catherine-laboure',
      calendarScope: 'VINCENTIAN_FAMILY',
      celebrationType: 'FIXED_DATE',
      fixedMonth: 11,
      fixedDay: 28,
      baseRankCode: 'MEMORIAL_OBLIGATORY',
      liturgicalColor: 'WHITE',
      linkedSaintIds: [],
      translations: {
        vi: { title: 'Thánh nữ Catarina Labouré, trinh nữ' },
      },
    },
  ];

  const overridesBundle: HourSlotOverridesBundle = {
    'vincentian:st-vincent-de-paul': {
      MORNING_PRAYER: {
        slot_prayer: {
          textByLang: {
            vi: '<p>Lạy Chúa, Chúa đã ban cho Thánh Vinh Sơn tinh thần tông đồ đặc biệt để phục vụ người nghèo.</p>',
          },
        },
      },
    },
  };

  // Match by date without leading zero + Vietnamese without accents
  const dec8 = filterAndSortAdminCelebrations({
    celebrations,
    scope: 'GENERAL_FEAST',
    query: 'vo nhiem 8/12',
    referenceYear: 2026,
    overridesBundle,
  });
  assert.deepEqual(
    dec8.map((c) => c.slug),
    ['immaculate-conception']
  );

  // Match by custom override text inside slot_prayer
  const byOverrideText = filterAndSortAdminCelebrations({
    celebrations,
    scope: 'VINCENTIAN_FEAST',
    query: 'tinh than tong do',
    referenceYear: 2026,
    overridesBundle,
  });
  assert.deepEqual(
    byOverrideText.map((c) => c.slug),
    ['st-vincent-de-paul']
  );

  // Filter HAS_OVERRIDES vs INHERITED_ONLY
  const hasOv = filterAndSortAdminCelebrations({
    celebrations,
    scope: 'VINCENTIAN_FEAST',
    overrideFilter: 'HAS_OVERRIDES',
    referenceYear: 2026,
    overridesBundle,
  });
  assert.deepEqual(
    hasOv.map((c) => c.slug),
    ['st-vincent-de-paul']
  );

  // Filter by rank MEMORIAL
  const memorials = filterAndSortAdminCelebrations({
    celebrations,
    scope: 'VINCENTIAN_FEAST',
    rankFilter: 'MEMORIAL',
    referenceYear: 2026,
    overridesBundle,
  });
  assert.deepEqual(
    memorials.map((c) => c.slug),
    ['st-catherine-laboure']
  );
});

test('filterAdminHourSlots filters by slot status and diacritic-insensitive keyword across title and content', () => {
  const hourType = 'MORNING_PRAYER' as const;
  const applicable = getApplicableSlotsForHour(hourType);
  const resolved = resolveHourSlotsWithInheritance({
    hourType,
    lang: 'vi',
    layersTopToBottom: [
      {
        kind: 'VINCENTIAN_FEAST',
        layerKey: 'vincentian:st-vincent',
        labelVi: 'Thánh Vinh Sơn',
        cmsSlots: {
          slot_prayer: {
            textByLang: {
              vi: 'Lạy Chúa, xin cho chúng con biết noi gương Đức ái Thánh Vinh Sơn.',
            },
          },
        },
      },
      {
        kind: 'PSALTER_BASE',
        layerKey: 'psalter:1:0',
        labelVi: 'Ca vịnh I',
        builtInSlots: {
          slot_reading_1: {
            citation: 'Is 61,1-2',
            textByLang: {
              vi: 'Thần Khí Đức Chúa ngự trên tôi để loan báo Tin Mừng cho kẻ nghèo hèn.',
            },
          },
        },
      },
    ],
  });

  const onlyOverridden = filterAdminHourSlots({
    applicableSlots: applicable,
    resolvedSlots: resolved,
    editingSlotIds: new Set<LiturgicalSlotId>(),
    hourType,
    lang: 'vi',
    statusFilter: 'OVERRIDDEN',
  });
  assert.deepEqual(
    onlyOverridden.map((s) => s.id),
    ['slot_prayer']
  );

  const byCitation = filterAdminHourSlots({
    applicableSlots: applicable,
    resolvedSlots: resolved,
    editingSlotIds: new Set<LiturgicalSlotId>(),
    hourType,
    lang: 'vi',
    query: 'is 61 ngheo hen',
  });
  assert.deepEqual(
    byCitation.map((s) => s.id),
    ['slot_reading_1']
  );
});

test('parseFeastDateParts and formatSaintFeastDate handle numeric, DD/MM string, and invalid/missing dates', () => {
  assert.deepEqual(parseFeastDateParts({ feastDay: 4, feastMonth: 1 }), { month: 1, day: 4 });
  assert.deepEqual(parseFeastDateParts({ feastDate: '18/12' }), { month: 12, day: 18 });
  assert.deepEqual(parseFeastDateParts({ feastDate: '7/1' }), { month: 1, day: 7 });
  assert.equal(parseFeastDateParts({ feastDay: 0, feastMonth: 0 }), null);
  assert.equal(parseFeastDateParts({ feastDate: 'Chưa rõ' }), null);
  assert.equal(parseFeastDateParts({ feastDay: Number.NaN, feastMonth: 9 }), null);

  assert.equal(formatSaintFeastDate({ feastDay: 4, feastMonth: 1 }, 'vi'), '04/01');
  assert.equal(formatSaintFeastDate({ feastDay: 0, feastMonth: 0 }, 'vi'), 'Chưa rõ');
  assert.equal(formatSaintFeastDate({ feastDay: 0, feastMonth: 0 }, 'en'), 'Undated');
});

test('calendar-year saint sorting orders Jan 01 -> Dec 31, breaks same-day ties by rank then name, and puts undated saints last', () => {
  const makeSaint = (
    id: string,
    fullName: string,
    canonizationRank: SaintProfile['canonizationRank'],
    feastDay: number,
    feastMonth: number
  ): SaintProfile => ({
    id,
    slug: id,
    canonizationRank,
    branchCode: 'CM',
    countryCode: 'FR',
    feastDay,
    feastMonth,
    translations: {
      vi: {
        fullName,
        religiousTitle: 'Linh mục',
        countryName: 'Pháp',
        famousQuote: '',
        shortBio: '',
        fullBiography: '',
      },
    },
  });

  const unsorted: SaintProfile[] = [
    makeSaint('bl-valle', 'Chân phước Giulia Nemesia Valle', 'BLESSED', 18, 12),
    makeSaint('undated-a', 'Tôi tớ Chúa Chưa rõ ngày lễ', 'SERVANT_OF_GOD', 0, 0),
    makeSaint('bl-feb1-b', 'Chân phước B (01/02)', 'BLESSED', 1, 2),
    makeSaint('st-feb1', 'Thánh A (01/02)', 'SAINT', 1, 2),
    makeSaint('bl-feb1-a', 'Chân phước A (01/02)', 'BLESSED', 1, 2),
    makeSaint('st-vincent', 'Thánh Vinh Sơn Phaolô', 'SAINT', 27, 9),
    makeSaint('bl-lindalva', 'Chân phước Lindalva Justo de Oliveira', 'BLESSED', 7, 1),
    makeSaint('st-elizabeth', 'Thánh Elizabeth Ann Seton', 'SAINT', 4, 1),
    makeSaint('st-louise', 'Thánh nữ Louise de Marillac', 'SAINT', 9, 5),
  ];

  // Default calendar-year sorting via both Heritage and Admin helpers
  const heritageSorted = filterAndSortHeritageSaints(unsorted, {});
  const adminSorted = filterAndSortAdminSaints(unsorted, {});
  const expectedCalendarOrder = [
    'st-elizabeth', // 04/01
    'bl-lindalva',  // 07/01
    'st-feb1',      // 01/02 (SAINT before BLESSED)
    'bl-feb1-a',    // 01/02 (BLESSED alphabetical A)
    'bl-feb1-b',    // 01/02 (BLESSED alphabetical B)
    'st-louise',    // 09/05
    'st-vincent',   // 27/09
    'bl-valle',     // 18/12
    'undated-a',    // undated strictly last
  ];
  assert.deepEqual(
    heritageSorted.map((s) => s.id),
    expectedCalendarOrder
  );
  assert.deepEqual(
    adminSorted.map((s) => s.id),
    expectedCalendarOrder
  );

  // Direct comparator consistency
  const directlySorted = [...unsorted].sort((a, b) => compareSaintsByCalendarDate(a, b, 'vi'));
  assert.deepEqual(
    directlySorted.map((s) => s.id),
    expectedCalendarOrder
  );

  // Month grouping produces distinct consecutive month buckets with undated group last
  const groups = groupSaintsByFeastMonth(heritageSorted);
  assert.deepEqual(
    groups.map((g) => ({ month: g.month, count: g.saints.length })),
    [
      { month: 1, count: 2 },
      { month: 2, count: 3 },
      { month: 5, count: 1 },
      { month: 9, count: 1 },
      { month: 12, count: 1 },
      { month: null, count: 1 },
    ]
  );

  // Rank sort orders SAINT -> BLESSED -> SERVANT_OF_GOD, each sub-sorted by calendar date
  const byRank = filterAndSortHeritageSaints(unsorted, { sortBy: 'RANK' });
  assert.deepEqual(
    byRank.map((s) => s.id),
    [
      'st-elizabeth', // SAINT 04/01
      'st-feb1',      // SAINT 01/02
      'st-louise',    // SAINT 09/05
      'st-vincent',   // SAINT 27/09
      'bl-lindalva',  // BLESSED 07/01
      'bl-feb1-a',    // BLESSED 01/02
      'bl-feb1-b',    // BLESSED 01/02
      'bl-valle',     // BLESSED 18/12
      'undated-a',    // SERVANT_OF_GOD undated
    ]
  );

  // Diacritic-insensitive keyword search in Heritage Saints
  const searchSeton = filterAndSortHeritageSaints(unsorted, { query: 'elizabeth 4/1' });
  assert.deepEqual(
    searchSeton.map((s) => s.id),
    ['st-elizabeth']
  );
});

