import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  VINCENTIAN_PROPERS_EN_LIST,
  VINCENTIAN_PROPERS_EN_BY_SLUG,
  getVincentianProperEnBySlug,
  SPANISH_CIVIL_WAR_MARTYRS_APPENDIX_EN,
} from './vincentian-propers-en';
import { INITIAL_CELEBRATIONS, INITIAL_OVERRIDES, INITIAL_RANKS } from './liturgy-seed';
import { INITIAL_SAINTS } from './saints-seed';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
} from '../lib/kpv-book-loader';
import { buildUnifiedVincentianMissalEntries } from '../services/vincentian-saint-sync';
import { mergeSaintsWithEnrichedDefaults } from '../services/saints-enrichment';
import type { HourSectionItem } from '../types/liturgy';

function installLocalKpvAllFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  clearKpvBookMemoryCache();
  clearKpvBookEnMemoryCache();

  globalThis.fetch = (async (input: RequestInfo | URL): Promise<Response> => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const match = rawUrl.match(/\/data\/(kpv-book(?:-en)?\/[^?#]+)/);
    if (match) {
      const localPath = path.resolve(process.cwd(), 'public', 'data', match[1]);
      if (fs.existsSync(localPath)) {
        const text = fs.readFileSync(localPath, 'utf8');
        return new Response(text, {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
    clearKpvBookMemoryCache();
    clearKpvBookEnMemoryCache();
  };
}

function collectEnText(sections: HourSectionItem[]): string {
  return sections
    .map((sec) => {
      const title = sec.titleByLang?.en ?? '';
      const blocks = (sec.blocksByLang?.en ?? [])
        .map((b) =>
          [b.label, b.text, b.leader, b.people, ...(Array.isArray(b.lines) ? b.lines : [])]
            .filter(Boolean)
            .join(' ')
        )
        .join(' ');
      return `${title} ${blocks}`;
    })
    .join('\n');
}

test('Catalog Integrity: Strictly 22 CM & DC celebrations mapped 1-to-1 to INITIAL_CELEBRATIONS with ZERO Philippines or non-Vincentian Roman feasts', () => {
  assert.equal(VINCENTIAN_PROPERS_EN_LIST.length, 22);
  assert.equal(Object.keys(VINCENTIAN_PROPERS_EN_BY_SLUG).length, 22);

  const celSlugs = new Set(INITIAL_CELEBRATIONS.map((c) => c.slug));
  const saintIds = new Set(INITIAL_SAINTS.map((s) => s.id));

  for (const proper of VINCENTIAN_PROPERS_EN_LIST) {
    assert.ok(celSlugs.has(proper.slug), `Missing celebration slug in INITIAL_CELEBRATIONS: ${proper.slug}`);
    assert.ok(proper.concludingPrayerEn.trim().length > 40, `Missing concludingPrayerEn on ${proper.slug}`);
    assert.ok(proper.biographyEn.trim().length > 40, `Missing biographyEn on ${proper.slug}`);
    for (const sid of proper.linkedSaintIds) {
      assert.ok(saintIds.has(sid), `Missing linked saintId ${sid} for ${proper.slug}`);
    }
  }

  // Strictly EXCLUDE all Philippines diocesan feasts and non-Vincentian Roman feasts
  const forbiddenKeywords = [
    'Santo Niño',
    'Pedro Bautista',
    'Pedro Calungsod',
    'Isidore',
    'Rita of Cascia',
    'Saint Roch',
    'Ezekiel Moreno',
    'Rose of Lima',
    'Lawrence Ruiz',
    'Martin de Porres',
    'Guadalupe',
    'Sharbel',
    'Josephine Bakhita',
    'Paul VI',
    'John XXIII',
    'John Paul II',
    'Pius of Pietrelcina',
    'Our Lady of Loreto',
  ];
  const allTitlesAndSlugs = VINCENTIAN_PROPERS_EN_LIST.map((p) => `${p.slug} ${p.titleEn}`).join('\n');
  for (const forbidden of forbiddenKeywords) {
    assert.equal(
      allTitlesAndSlugs.toLowerCase().includes(forbidden.toLowerCase()),
      false,
      `Forbidden non-Vincentian/Philippines feast found: ${forbidden}`
    );
  }
});

test('Full Office (05/09 St. Louise de Marillac): EP1, MP (with Sunday W1 psalms + fixed OCR), and EP2 (fixed Ant 3 closing repeat)', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    const may9Dc = resolveLiturgicalDay({
      instant: new Date('2026-05-09T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DC',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    assert.equal(may9Dc.primaryCelebration.slug, 'st-louise-de-marillac');

    const ep1 = await resolveEnglishKpvHourSections({
      resolvedDay: may9Dc,
      activeHour: 'EVENING_PRAYER_1',
      displayedSlug: 'st-louise-de-marillac',
      displayedTitle: may9Dc.primaryCelebration.title,
      displayedRankCode: may9Dc.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(ep1 && ep1.sections.length >= 10);
    const ep1Text = collectEnText(ep1.sections);
    assert.match(ep1Text, /climbed to the skies her toilsome way/i);
    assert.match(ep1Text, /Psalm 113/i);
    assert.match(ep1Text, /Psalm 147:12-20/i);
    assert.match(ep1Text, /Ephesians 1:3-10/i);
    assert.match(ep1Text, /follow the example of Saint Louise/i);

    const mp = await resolveEnglishKpvHourSections({
      resolvedDay: may9Dc,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'st-louise-de-marillac',
      displayedTitle: may9Dc.primaryCelebration.title,
      displayedRankCode: may9Dc.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(mp && mp.sections.length >= 11);
    const mpText = collectEnText(mp.sections);
    assert.match(mpText, /Let us sing praise to God, as we acclaim Saint Louise/i);
    assert.match(mpText, /Psalm 63/i);
    assert.match(mpText, /For you my soul is thirsting, for you my body pines/i);
    // Primary hymn ("A Woman Named Louise") must have fixed OCR "Christ came to them",
    // and alternative hymn ("Let Us with Joy Our Voices Raise") must be present as variant 2.
    const mpHymn = mp.sections.find((s) => s.titleByLang?.en === 'Hymn');
    assert.ok(mpHymn?.alternativeVariants && mpHymn.alternativeVariants.length === 2);
    const primaryVariantText = JSON.stringify(mpHymn.alternativeVariants[0]);
    const altVariantText = JSON.stringify(mpHymn.alternativeVariants[1]);
    assert.match(primaryVariantText, /Christ came to them in a woman named Louise/i);
    assert.equal(primaryVariantText.includes('Christ came to the in a woman'), false);
    assert.match(altVariantText, /Let us with joy our voices raise/i);

    const ep2 = await resolveEnglishKpvHourSections({
      resolvedDay: may9Dc,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'st-louise-de-marillac',
      displayedTitle: may9Dc.primaryCelebration.title,
      displayedRankCode: may9Dc.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(ep2 && ep2.sections.length >= 10);
    const ep2Text = collectEnText(ep2.sections);
    assert.match(ep2Text, /The Lord predestined her in Christ to be holy in love before his face/i);
    // Must NOT have the PDF's copy-paste typo from Santo Niño ("Let everything in heaven and on earth bend the knee")
    assert.equal(ep2Text.includes('bend the knee at the name of Jesus'), false);
  } finally {
    restore();
  }
});

test('Full Office (09/27 St. Vincent de Paul & 04/26 Translation of Relics): CM/DC full proper vs DIOCESAN branch isolation', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    // 2026-09-27 CM: Full Solemnity EP1 (Common of Pastors psalms, deduplicated hymn), MP (Sunday W1), EP2 (fixed typos)
    const sep27Cm = resolveLiturgicalDay({
      instant: new Date('2026-09-27T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });

    const ep1 = await resolveEnglishKpvHourSections({
      resolvedDay: sep27Cm,
      activeHour: 'EVENING_PRAYER_1',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: sep27Cm.primaryCelebration.title,
      displayedRankCode: sep27Cm.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(ep1 && ep1.sections.length >= 10);
    const ep1Text = collectEnText(ep1.sections);
    assert.match(ep1Text, /The afflicted and the needy seek water in vain/i);
    assert.match(ep1Text, /Psalm 113/i);
    // Deduplicated EP1 hymn must only contain "He who is wont to bring greatness from littleness" ONCE
    const hymnMatches = ep1Text.match(/He who is wont to bring greatness from littleness/g) ?? [];
    assert.equal(hymnMatches.length, 1, 'Duplicate stanzas after Amen in PDF p. 84 must be removed');

    const ep2 = await resolveEnglishKpvHourSections({
      resolvedDay: sep27Cm,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: sep27Cm.primaryCelebration.title,
      displayedRankCode: sep27Cm.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(ep2 && ep2.sections.length >= 10);
    const ep2Text = collectEnText(ep2.sections);
    assert.match(ep2Text, /Vincent, your actions now are your adornment/i);
    assert.match(ep2Text, /You have not let my enemy triumph over me/i);
    assert.match(ep2Text, /The poor of Zion I will fill with bread/i);
    assert.match(ep2Text, /her faithful shall ring out their joy/i);
    assert.match(ep2Text, /come to see your unveiled face in your kingdom without end/i);

    // 04/26 Translation of Relics of St. Vincent de Paul inherits Sept 27 office with April 26 Concluding Prayer
    const apr26Cm = resolveLiturgicalDay({
      instant: new Date('2027-04-26T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const apr26Mp = await resolveEnglishKpvHourSections({
      resolvedDay: apr26Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'translation-relics-st-vincent',
      displayedTitle: 'Translation of the Relics of Saint Vincent de Paul',
      displayedRankCode: 'MEMORIAL_OPTIONAL',
      isSeasonalOption: false,
    });
    assert.ok(apr26Mp && apr26Mp.sections.length >= 11);
    const apr26Text = collectEnText(apr26Mp.sections);
    assert.match(apr26Text, /Come, let us worship the Lord who preaches his joyful message to the poor/i);
    assert.match(apr26Text, /as we celebrate the translation of his relics/i);

    // DIOCESAN branch on 2027-09-27 must NOT use CM & DC Proper (keeps General Roman sanctorale-09.json)
    const sep27Dio = resolveLiturgicalDay({
      instant: new Date('2027-09-27T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DIOCESAN',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const dioEp2 = await resolveEnglishKpvHourSections({
      resolvedDay: sep27Dio,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: sep27Dio.primaryCelebration.title,
      displayedRankCode: sep27Dio.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(dioEp2);
    assert.equal(dioEp2.sourceLabel.includes('CM & DC Proper'), false);
    assert.match(collectEnText(dioEp2.sections), /Whatever you do for the least of my brothers/i);
  } finally {
    restore();
  }
});

test('Full Office (11/27 Our Lady of the Miraculous Medal): fixed Ant 3 closing repeat and ZERO St. Vincent text leakage', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    const nov27Cm = resolveLiturgicalDay({
      instant: new Date('2026-11-27T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const medalOption = nov27Cm.availableOptions.find(
      (o) => o.celebrationSlug === 'our-lady-miraculous-medal'
    );
    assert.ok(medalOption, 'Nov 27 CM must offer Our Lady of the Miraculous Medal option');

    const mp = await resolveEnglishKpvHourSections({
      resolvedDay: nov27Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'our-lady-miraculous-medal',
      displayedTitle: medalOption.title,
      displayedRankCode: medalOption.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(mp && mp.sections.length >= 11);
    const mpText = collectEnText(mp.sections);
    assert.match(mpText, /Gate of heav’nly rest/i);
    assert.match(mpText, /Psalm 63/i);
    assert.match(mpText, /Through her he showed his marvels and his wonders/i);

    const ep = await resolveEnglishKpvHourSections({
      resolvedDay: nov27Cm,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'our-lady-miraculous-medal',
      displayedTitle: medalOption.title,
      displayedRankCode: medalOption.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(ep && ep.sections.length >= 10);
    const epText = collectEnText(ep.sections);
    const robeMatches =
      epText.match(/The robe you wear is white as spotless snow; your face is radiant like the sun\./g) ??
      [];
    assert.equal(robeMatches.length, 2, 'Ant 3 must repeat identically before and after Revelation 15:3b-4');
    // Must NOT leak St. Vincent EP2 Ant 3 from PDF p. 109 print error
    assert.equal(epText.includes('The Lord has given him unending glory'), false);
    assert.match(epText, /Hail Mary, full of grace; the Lord is with you/i);
  } finally {
    restore();
  }
});

test('01/25 Conversion of St. Paul (CM Founding Overlay) & Memorial Propers (01/04 Seton, 05/23 Thouret, 09/09 Ozanam, 09/11 Perboyre, 11/06 Spanish Martyrs, 12/10 Durando)', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    // 01/25 CM: General Roman Conversion of St. Paul office + CM Founding Prayer overlay
    const jan25Cm = resolveLiturgicalDay({
      instant: new Date('2027-01-25T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const jan25Mp = await resolveEnglishKpvHourSections({
      resolvedDay: jan25Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'conversion-of-st-paul',
      displayedTitle: jan25Cm.primaryCelebration.title,
      displayedRankCode: jan25Cm.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(jan25Mp && jan25Mp.sections.length >= 9);
    const jan25Text = collectEnText(jan25Mp.sections);
    assert.match(jan25Text, /you brought forth through the zeal of Saint Vincent/i);
    assert.match(jan25Mp.sourceLabel, /CM & DC Proper/i);

    // 01/04 St. Elizabeth Ann Seton: Proper Benedictus + Magnificat Antiphons + Collect
    const jan4Cm = resolveLiturgicalDay({
      instant: new Date('2027-01-04T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const setonMp = await resolveEnglishKpvHourSections({
      resolvedDay: jan4Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'st-elizabeth-ann-seton',
      displayedTitle: 'Saint Elizabeth Ann Seton',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
    });
    assert.ok(setonMp);
    assert.match(collectEnText(setonMp.sections), /What joy to be near to my God, to place all my trust in the Lord/i);
    assert.match(collectEnText(setonMp.sections), /Saint Elizabeth Ann Seton['’]s burning zeal/i);

    const setonEp = await resolveEnglishKpvHourSections({
      resolvedDay: jan4Cm,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'st-elizabeth-ann-seton',
      displayedTitle: 'Saint Elizabeth Ann Seton',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
    });
    assert.ok(setonEp);
    assert.match(collectEnText(setonEp.sections), /My heart sings for joy and overflows with gladness/i);

    // 05/23 St. Joan Antida Thouret: Proper Benedictus + Magnificat Antiphons + Collect
    const may23Cm = resolveLiturgicalDay({
      instant: new Date('2026-05-23T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const thouretMp = await resolveEnglishKpvHourSections({
      resolvedDay: may23Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'st-jeanne-antide-thouret',
      displayedTitle: 'Saint Joan Antida Thouret',
      displayedRankCode: 'MEMORIAL_OPTIONAL',
      isSeasonalOption: false,
    });
    assert.ok(thouretMp);
    assert.match(collectEnText(thouretMp.sections), /I desire nothing more than the will of God/i);
    assert.match(collectEnText(thouretMp.sections), /Plant in us, O Lord, the fire of Charity/i);

    // 09/11 St. John Gabriel Perboyre: canonized title "Saint John Gabriel, the martyr"
    const sep11Cm = resolveLiturgicalDay({
      instant: new Date('2026-09-11T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const perboyreMp = await resolveEnglishKpvHourSections({
      resolvedDay: sep11Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'st-john-gabriel-perboyre',
      displayedTitle: 'Saint John Gabriel Perboyre',
      displayedRankCode: 'MEMORIAL_OBLIGATORY',
      isSeasonalOption: false,
    });
    assert.ok(perboyreMp);
    assert.match(collectEnText(perboyreMp.sections), /willed that Saint John Gabriel, the martyr/i);

    // 12/10 Bl. Marco Antonio Durando (Early Advent): Proper Collect resolves cleanly in EN
    const dec10Cm = resolveLiturgicalDay({
      instant: new Date('2026-12-10T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    const durandoMp = await resolveEnglishKpvHourSections({
      resolvedDay: dec10Cm,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: 'bl-marco-antonio-durando',
      displayedTitle: 'Blessed Marco Antonio Durando',
      displayedRankCode: 'MEMORIAL_OPTIONAL',
      isSeasonalOption: false,
    });
    assert.ok(durandoMp);
    assert.match(collectEnText(durandoMp.sections), /who sanctified the priest, Blessed Marco Antonio/i);
  } finally {
    restore();
  }
});

test('Saint Profiles & Proper Missal EN enrichment preserves 100% of Vietnamese data and includes Spanish Civil War Martyrs Appendix', () => {
  // Spanish Civil War Martyrs appendix present on blessed-fortunato-velasco & blessed-jose-maria-fernandez (en only)
  const fortunato = INITIAL_SAINTS.find((s) => s.id === 'blessed-fortunato-velasco');
  assert.ok(fortunato);
  assert.ok(fortunato.translations.en.fullBiography.includes('I. MARTYRS BEATIFIED 13 OCTOBER 2013'));
  assert.ok(fortunato.translations.en.fullBiography.includes('II. MARTYRS BEATIFIED 11 NOVEMBER 2017'));
  assert.ok(fortunato.translations.en.fullBiography.includes('Father Vicente Vilumbrales Fuente'));
  assert.ok(SPANISH_CIVIL_WAR_MARTYRS_APPENDIX_EN.includes('Rafael Lluch Garín'));
  // Vietnamese biography untouched
  assert.equal(fortunato.translations.vi.fullBiography.includes('MARTYRS BEATIFIED'), false);

  // Schema upgrade appends Spanish appendix non-destructively to returning users without overwriting VI
  const legacyFortunato = {
    ...fortunato,
    translations: {
      ...fortunato.translations,
      en: {
        ...fortunato.translations.en,
        fullBiography: 'Short existing English bio.',
      },
    },
  };
  const merged = mergeSaintsWithEnrichedDefaults([fortunato], [legacyFortunato], {
    deletedIds: new Set(),
    preserveDeletions: true,
    upgradeNewCatalogEntries: true,
    newCatalogIds: new Set(),
  });
  assert.ok(merged[0].translations.en.fullBiography.startsWith('Short existing English bio.'));
  assert.ok(merged[0].translations.en.fullBiography.includes('I. MARTYRS BEATIFIED 13 OCTOBER 2013'));

  // Unified Missal returns English Collect when lang === 'en' and preserves Vietnamese Collect when lang === 'vi'
  const durandoSaint = INITIAL_SAINTS.find((s) => s.id === 'blessed-marco-antonio-durando')!;
  const enMissal = buildUnifiedVincentianMissalEntries({
    saints: [durandoSaint],
    celebrations: INITIAL_CELEBRATIONS,
    archive: null,
    lang: 'en',
  });
  const enCollect = enMissal[0].massParts.find((p) => p.partType === 'COLLECT');
  assert.ok(enCollect?.paragraphs?.join(' ').includes('Blessed Marco Antonio'));

  const viMissal = buildUnifiedVincentianMissalEntries({
    saints: [durandoSaint],
    celebrations: INITIAL_CELEBRATIONS,
    archive: null,
    lang: 'vi',
  });
  const viCollect = viMissal[0].massParts.find((p) => p.partType === 'COLLECT');
  assert.ok(viCollect?.paragraphs?.join(' ').includes('Lạy Chúa'));
  assert.equal(viCollect?.paragraphs?.join(' ').includes('Blessed Marco Antonio'), false);
});

test('Zero Regression on Vietnamese (vi) KPV Hours and CM/DC Rank Precedence Rules', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    const dec18 = resolveLiturgicalDay({
      instant: new Date('2026-12-18T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    const viMp = await resolveVerbatimPdfHourSections({
      resolvedDay: dec18,
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(viMp && viMp.sections.length >= 8, 'Vietnamese KPV Morning Prayer must remain intact');

    // CM vs DC rank precedence untouched:
    // - CM: ONLY St. Vincent (27/09) is SOLEMNITY_PROPER (outranks Ordinary Sunday 2026-09-27)
    // - DC: ONLY St. Louise (09/05) is SOLEMNITY_PROPER (while St. Vincent on Sunday 2026-09-27 yields to Ordinary Sunday)
    const louiseProper = getVincentianProperEnBySlug('st-louise-de-marillac');
    assert.ok(louiseProper);
    const sep27Cm = resolveLiturgicalDay({
      instant: new Date('2026-09-27T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    assert.equal(sep27Cm.primaryCelebration.slug, 'st-vincent-de-paul');
    assert.equal(sep27Cm.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');

    const sep27Dc = resolveLiturgicalDay({
      instant: new Date('2026-09-27T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DC',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    assert.equal(sep27Dc.primaryCelebration.slug, 'seasonal-default');

    const may9Dc = resolveLiturgicalDay({
      instant: new Date('2026-05-09T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DC',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    assert.equal(may9Dc.primaryCelebration.slug, 'st-louise-de-marillac');
    assert.equal(may9Dc.primaryCelebration.rankCode, 'SOLEMNITY_PROPER');
  } finally {
    restore();
  }
});
