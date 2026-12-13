import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SAINTS } from '../data/saints-seed';
import {
  filterAdminSaints,
  getSaintInitialsMonogram,
  isGenericOrMissingSaintBio,
  isSaintMissingPortrait,
  LEGACY_GENERIC_BIO_MARKER_VI,
  mergeSaintsWithEnrichedDefaults,
  splitBiographyParagraphs,
  stripOuterQuotes,
} from './saints-enrichment';
import {
  computeResizedDimensions,
  estimateDataUrlBytes,
  validatePortraitUrl,
} from './portrait-image-optimizer';

test('all 81 INITIAL_SAINTS have complete metadata and rich multi-paragraph Vietnamese biographies with zero legacy stubs', () => {
  assert.equal(INITIAL_SAINTS.length, 81, 'Expected 81 Vincentian Family Saint & Blessed profiles');

  const failingIds: string[] = [];
  for (const saint of INITIAL_SAINTS) {
    const vi = saint.translations.vi;
    assert.ok(vi, `Missing vi translation for ${saint.id}`);
    assert.ok(vi.fullName.trim().length > 0, `Missing vi fullName for ${saint.id}`);
    assert.ok(vi.religiousTitle.trim().length > 0, `Missing vi religiousTitle for ${saint.id}`);
    assert.ok(vi.countryName.trim().length > 0, `Missing vi countryName for ${saint.id}`);
    assert.ok(vi.famousQuote.trim().length > 0, `Missing vi famousQuote for ${saint.id}`);
    assert.ok(vi.shortBio.trim().length > 0, `Missing vi shortBio for ${saint.id}`);
    assert.ok(saint.feastMonth >= 1 && saint.feastMonth <= 12, `Invalid feastMonth for ${saint.id}`);
    assert.ok(saint.feastDay >= 1 && saint.feastDay <= 31, `Invalid feastDay for ${saint.id}`);
    assert.ok(Boolean(saint.birthYear && saint.deathYear), `Missing birth/death year for ${saint.id}`);

    if (isGenericOrMissingSaintBio(saint, 'vi')) {
      failingIds.push(saint.id);
    }
    const paragraphs = splitBiographyParagraphs(vi.fullBiography);
    assert.ok(
      paragraphs.length >= 3,
      `Expected >= 3 paragraphs in vi fullBiography for ${saint.id}, got ${paragraphs.length}`
    );
    assert.ok(
      !vi.fullBiography.includes(LEGACY_GENERIC_BIO_MARKER_VI),
      `Legacy boilerplate still present in ${saint.id}`
    );
  }

  assert.deepEqual(failingIds, [], `Expected zero incomplete saint biographies, found: ${failingIds.join(', ')}`);
});

test('key requested Vincentian saints have dedicated rich biographies', () => {
  const keyIds = [
    'saint-vincent-de-paul',
    'saint-louise-de-marillac',
    'saint-elizabeth-ann-seton',
    'blessed-lindalva-justo',
    'blessed-rosalie-rendu',
    'blessed-jan-havlik',
    'blessed-ghebre-michael',
    'blessed-marta-wiecka',
    'blessed-marco-antonio-durando',
  ];

  for (const id of keyIds) {
    const found = INITIAL_SAINTS.find((s) => s.id === id);
    assert.ok(found, `Missing key saint ${id}`);
    const paragraphs = splitBiographyParagraphs(found.translations.vi.fullBiography);
    assert.ok(paragraphs.length >= 3, `Expected >= 3 paragraphs for ${id}`);
    assert.ok(found.translations.vi.fullBiography.length >= 500, `Expected rich biography for ${id}`);
  }
});

test('getSaintInitialsMonogram strips Vietnamese and English honorifics cleanly', () => {
  assert.equal(getSaintInitialsMonogram('Thánh Vinh Sơn Phaolô'), 'VP');
  assert.equal(getSaintInitialsMonogram('Thánh nữ Louise de Marillac'), 'LM');
  assert.equal(getSaintInitialsMonogram('Thánh Elizabeth Ann Seton'), 'ES');
  assert.equal(getSaintInitialsMonogram('Chân phước Rosalie Rendu'), 'RR');
  assert.equal(getSaintInitialsMonogram('Chân phước Ján Havlík'), 'JH');
  assert.equal(getSaintInitialsMonogram('Chân phước Ghebre Michael'), 'GM');
  assert.equal(getSaintInitialsMonogram('Đấng Đáng Kính Janez Frančišek Gnidovec'), 'JG');
  assert.equal(getSaintInitialsMonogram('Tôi Tớ Chúa Vincent Lebbe (Lôi Minh Viễn)'), 'VL');
});

test('stripOuterQuotes removes repeated curved and straight quotation marks', () => {
  assert.equal(stripOuterQuotes('“Đức ái phải sáng tạo.”'), 'Đức ái phải sáng tạo.');
  assert.equal(stripOuterQuotes('““Hãy yêu thương người nghèo””'), 'Hãy yêu thương người nghèo');
  assert.equal(stripOuterQuotes('"Simple quote"'), 'Simple quote');
});

test('filterAdminSaints accurately filters missing portraits, missing bios, search, and branch', () => {
  const missingPortraits = filterAdminSaints(INITIAL_SAINTS, { qualityFilter: 'MISSING_PORTRAIT' });
  assert.equal(missingPortraits.length, 80, 'Only St. Vincent de Paul has a default portrait');
  assert.ok(!missingPortraits.some((s) => s.id === 'saint-vincent-de-paul'));
  assert.equal(isSaintMissingPortrait(INITIAL_SAINTS[0]), false);

  const missingBios = filterAdminSaints(INITIAL_SAINTS, { qualityFilter: 'MISSING_BIO' });
  assert.equal(missingBios.length, 0, 'All 81 default saints should have complete biographies');

  const queryHit = filterAdminSaints(INITIAL_SAINTS, { query: 'Havlík', branch: 'CM' });
  assert.equal(queryHit.length, 1);
  assert.equal(queryHit[0].id, 'blessed-jan-havlik');
});

test('mergeSaintsWithEnrichedDefaults upgrades legacy stubs while preserving custom edits, portraits, and permanent deletions', () => {
  const vincentDef = INITIAL_SAINTS.find((s) => s.id === 'saint-vincent-de-paul')!;
  const setonDef = INITIAL_SAINTS.find((s) => s.id === 'saint-elizabeth-ann-seton')!;
  const rosalieDef = INITIAL_SAINTS.find((s) => s.id === 'blessed-rosalie-rendu')!;

  const legacyIncoming = [
    {
      ...vincentDef,
      portraitUrl: 'data:image/webp;base64,CUSTOM_PORTRAIT',
      translations: {
        ...vincentDef.translations,
        vi: {
          ...vincentDef.translations.vi,
          fullBiography: `Tiểu sử cũ. ${LEGACY_GENERIC_BIO_MARKER_VI}: đơn sơ.`,
        },
      },
    },
    {
      ...setonDef,
      translations: {
        ...setonDef.translations,
        vi: {
          ...setonDef.translations.vi,
          fullBiography: 'Đoạn 1 tùy chỉnh bởi Admin.\n\nĐoạn 2 tùy chỉnh riêng cho cộng đoàn.',
        },
      },
    },
  ];

  const merged = mergeSaintsWithEnrichedDefaults(
    [vincentDef, setonDef, rosalieDef],
    legacyIncoming,
    {
      deletedIds: new Set(['blessed-rosalie-rendu']),
      preserveDeletions: true,
      upgradeNewCatalogEntries: false,
      newCatalogIds: new Set(),
    }
  );

  // Deleted saint must NEVER resurrect
  assert.equal(merged.length, 2);
  assert.ok(!merged.some((s) => s.id === 'blessed-rosalie-rendu'));

  // Legacy boilerplate upgraded to enriched full biography while keeping custom portraitUrl
  const mergedVincent = merged.find((s) => s.id === 'saint-vincent-de-paul')!;
  assert.equal(mergedVincent.portraitUrl, 'data:image/webp;base64,CUSTOM_PORTRAIT');
  assert.ok(!mergedVincent.translations.vi.fullBiography.includes(LEGACY_GENERIC_BIO_MARKER_VI));
  assert.ok(splitBiographyParagraphs(mergedVincent.translations.vi.fullBiography).length >= 3);

  // Custom Admin biography preserved untouched
  const mergedSeton = merged.find((s) => s.id === 'saint-elizabeth-ann-seton')!;
  assert.ok(mergedSeton.translations.vi.fullBiography.startsWith('Đoạn 1 tùy chỉnh bởi Admin.'));
});

test('portrait image optimizer calculates downscaled bounds and validates portrait URLs', () => {
  assert.deepEqual(computeResizedDimensions(1200, 1600, 600, 800), { width: 600, height: 800 });
  assert.deepEqual(computeResizedDimensions(2000, 1000, 600, 800), { width: 600, height: 300 });
  assert.deepEqual(computeResizedDimensions(400, 500, 600, 800), { width: 400, height: 500 });

  assert.equal(estimateDataUrlBytes('data:image/webp;base64,AAAA'), 3);
  assert.equal(validatePortraitUrl('https://example.com/saint.jpg').valid, true);
  assert.equal(validatePortraitUrl('/assets/saints/vincent.jpg').valid, true);
  assert.equal(validatePortraitUrl('javascript:alert(1)').valid, false);
});

test('Saint Elizabeth Ann Seton (04/01) ships with complete Proper Vincentian Missal texts and hydrates cleanly on schema upgrade', async () => {
  const { buildUnifiedVincentianMissalEntries } = await import('./vincentian-saint-sync');
  const seton = INITIAL_SAINTS.find((s) => s.id === 'saint-elizabeth-ann-seton');
  assert.ok(seton, 'Expected saint-elizabeth-ann-seton in INITIAL_SAINTS');
  assert.equal(seton.feastMonth, 1);
  assert.equal(seton.feastDay, 4);
  assert.ok(seton.missal, 'Expected proper missal data on saint-elizabeth-ann-seton');

  // Verify all citations & exact liturgical sections
  assert.equal(seton.missal.entranceAntiphonCitation, 'Gr 17, 7-8');
  assert.ok(seton.missal.entranceAntiphonByLang?.vi?.includes('Phúc thay kẻ đặt niềm tin vào Đức Chúa và lấy Đức Chúa làm chỗ nương thân.'));
  assert.ok(seton.missal.collectByLang?.vi?.includes('ánh sáng huy hoàng của Chúa'));
  assert.ok(seton.missal.collectByLang?.vi?.includes('color: #991B1B">Chúng con cầu xin nhờ Đức Giêsu Kitô...'));

  assert.equal(seton.missal.firstReadingCitation, 'Gr 20, 7; 8b-9');
  assert.equal(seton.missal.firstReadingIntroByLang?.vi, 'Lời Chúa trong sách Ngôn sứ Giêrêmia');
  assert.ok(seton.missal.firstReadingByLang?.vi?.includes('Elizabét Anna đã phải chiến đấu chống lại gia đình mình'));
  assert.ok(seton.missal.firstReadingByLang?.vi?.includes('Lạy Đức Chúa Ngài đã quyến rũ con'));
  assert.ok(seton.missal.firstReadingByLang?.vi?.includes('<em>Đó là lời Chúa.</em>'));

  assert.equal(seton.missal.responsorialPsalmCitation, 'Tv 15');
  assert.equal(seton.missal.responsorialPsalmResponseByLang?.vi, 'Lạy Chúa, Chúa là nguồn hạnh phúc và niềm vui của con.');
  assert.equal((seton.missal.responsorialPsalmByLang?.vi?.match(/<strong>Đ\.<\/strong>/g) ?? []).length, 3);

  assert.equal(seton.missal.gospelAcclamationCitation, 'Ga 15, 16');
  assert.ok(seton.missal.gospelAcclamationByLang?.vi?.includes('Ha-lê-lui-a, Ha-lê-lui-a.'));

  assert.equal(seton.missal.gospelCitation, 'Ga 15, 9-17');
  assert.equal(seton.missal.gospelIntroByLang?.vi, 'Tin Mừng Chúa Giêsu Kitô theo thánh Gio-an');
  assert.ok(seton.missal.gospelByLang?.vi?.includes('Trước khi bỏ thế gian mà về cùng Chúa Cha'));
  assert.ok(seton.missal.gospelByLang?.vi?.includes('Điều Thầy truyền dạy anh em là hãy yêu thương nhau.'));

  assert.ok(seton.missal.prayerOverOfferingsByLang?.vi?.includes('xin khấng nhận lễ phẩm của dân Chúa'));
  assert.equal(seton.missal.prefaceTitleByLang?.vi, 'Kinh Tiền tụng');
  assert.ok(seton.missal.prefaceByLang?.vi?.includes('Chúa luôn làm sống lại sức mạnh của Giáo Hội'));
  assert.equal(seton.missal.communionAntiphonCitation, 'Ga 8, 12');
  assert.ok(seton.missal.communionAntiphonByLang?.vi?.includes('Ta là ánh sáng thế gian.'));
  assert.ok(seton.missal.prayerAfterCommunionByLang?.vi?.includes('sự tỏa lan chân lý'));

  // Unified Missal builder resolves PROPER_CMS with all 10 Mass parts
  const entries = buildUnifiedVincentianMissalEntries({
    saints: [seton],
    celebrations: [],
    archive: null,
    lang: 'vi',
  });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].dataSource, 'PROPER_CMS');
  const partTypes = entries[0].massParts.map((p) => p.partType);
  for (const required of [
    'ENTRANCE_ANTIPHON',
    'COLLECT',
    'FIRST_READING',
    'RESPONSORIAL_PSALM',
    'GOSPEL_ACCLAMATION',
    'GOSPEL',
    'PRAYER_OVER_OFFERINGS',
    'PREFACE',
    'COMMUNION_ANTIPHON',
    'PRAYER_AFTER_COMMUNION',
  ] as const) {
    assert.ok(partTypes.includes(required), `Missing ${required} in unified Missal entry for Seton`);
  }

  // Returning user upgrading from older schema without missal receives Seton's proper missal
  const legacySetonWithoutMissal = { ...seton, missal: undefined };
  const upgraded = mergeSaintsWithEnrichedDefaults([seton], [legacySetonWithoutMissal], {
    deletedIds: new Set(),
    preserveDeletions: true,
    upgradeNewCatalogEntries: true,
    newCatalogIds: new Set(),
  });
  assert.equal(upgraded[0].missal?.entranceAntiphonCitation, 'Gr 17, 7-8');
  assert.equal(upgraded[0].missal?.gospelCitation, 'Ga 15, 9-17');

  // Admin custom missal edit is NEVER overwritten during schema upgrade
  const adminEditedSeton = {
    ...seton,
    missal: {
      entranceAntiphonCitation: 'Gr 17, 7-8 (Custom)',
      entranceAntiphonByLang: { vi: '<p>Ca nhập lễ tùy chỉnh của Admin.</p>' },
    },
  };
  const preserved = mergeSaintsWithEnrichedDefaults([seton], [adminEditedSeton], {
    deletedIds: new Set(),
    preserveDeletions: true,
    upgradeNewCatalogEntries: true,
    newCatalogIds: new Set(),
  });
  assert.equal(preserved[0].missal?.entranceAntiphonCitation, 'Gr 17, 7-8 (Custom)');
});

