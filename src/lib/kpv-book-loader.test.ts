import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  appendCommemorationToHourItems,
  appendCommemorationToSeasonalHour,
  deduplicatePdfSectionIds,
  ensureUniqueHourSectionIds,
  extractPrimarySeasonalHourSections,
  inferCommonSlugForCelebration,
  mergeCmsProperOverridesIntoBaseSections,
  mergeMemorialWithBaseHour,
  parseLocalDateParts,
  pdfSectionsToHourItems,
  resolveCommonSlugFromRef,
  resolveSeasonLookup,
  type KpvBookIndex,
  type KpvCollectionData,
  type KpvComplineData,
  type KpvPsalterWeekData,
  type KpvSanctoraleMonthData,
  type KpvSeasonData,
  type PdfHourSection,
} from './kpv-book-loader';
import type { HourSectionItem } from '../types/liturgy';

const DATA_DIR = path.resolve(process.cwd(), 'public/data/kpv-book');

test('resolveCommonSlugFromRef maps official PDF rubric notes to Common slugs', () => {
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Các Thánh Mục Tử'), 'THANH_MUC_TU');
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Đức Trinh Nữ Maria'), 'DUC_MARIA');
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Các Thánh Tử Đạo'), 'THANH_TU_DAO');
  assert.equal(resolveCommonSlugFromRef('Lễ kính, xem Phần Chung Các Thánh Tông Đồ'), 'THANH_TONG_DO');
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Các Thánh Trinh Nữ'), 'THANH_TRINH_NU');
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Các Thánh TSĩ Hội Thánh'), 'THANH_TIEN_SI');
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Các Thánh Nam Tu Sĩ'), 'THANH_NAM');
  assert.equal(resolveCommonSlugFromRef('Lễ nhớ, xem Phần Chung Các Thánh Nữ'), 'THANH_NU');
  assert.equal(resolveCommonSlugFromRef('Lễ kính, xem Phần Chung Cung Hiến Thánh Đường'), 'CUNG_HIEN');
  assert.equal(resolveCommonSlugFromRef(''), null);
});

test('parseLocalDateParts computes MM-DD and UTC day-of-week accurately', () => {
  // 2026-09-27 is Sunday (0)
  const sep27 = parseLocalDateParts('2026-09-27');
  assert.equal(sep27.month, 9);
  assert.equal(sep27.day, 27);
  assert.equal(sep27.mmdd, '09-27');
  assert.equal(sep27.dayOfWeek, 0);

  // 2026-11-27 is Friday (5)
  const nov27 = parseLocalDateParts('2026-11-27');
  assert.equal(nov27.mmdd, '11-27');
  assert.equal(nov27.dayOfWeek, 5);
});

test('mergeMemorialWithBaseHour applies verbatim proper antiphon and collect for Sept 27 St. Vincent de Paul', () => {
  const sepData = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'sanctorale-09.json'), 'utf8')
  ) as KpvSanctoraleMonthData;
  const vincent = sepData.entriesByDate['09-27']?.[0];
  assert.ok(vincent, 'Sept 27 entry must exist in sanctorale-09.json');
  assert.match(vincent.title, /Vinh Sơn Phaolô/i);

  const psalterW1 = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'psalter-w1.json'), 'utf8')
  ) as KpvPsalterWeekData;
  const baseMorning = psalterW1.days['1'].hours.MORNING_PRAYER ?? [];
  assert.ok(baseMorning.length >= 6, 'Psalter Week 1 Monday Morning Prayer must have sections');

  const merged = mergeMemorialWithBaseHour(baseMorning, vincent, 'MORNING_PRAYER');
  const hourItems = pdfSectionsToHourItems(merged, 'test-vincent');

  const collect = hourItems.find((s) => /lời nguyện/i.test(s.titleByLang.vi));
  assert.ok(collect, 'Merged hour must include verbatim Lời nguyện');
  assert.ok(
    collect.blocksByLang.vi.some((b) => (b.text ?? '').includes('thánh Vinh Sơn Phaolô linh mục')),
    'Lời nguyện must contain verbatim PDF prayer for St. Vincent de Paul'
  );

  const hasProperAntiphon = hourItems.some((s) =>
    s.blocksByLang.vi.some(
      (b) => b.type === 'antiphon' && (b.text ?? '').includes('bênh vực cô nhi và đỡ nâng quả phụ')
    )
  );
  assert.ok(hasProperAntiphon, 'Merged Morning Prayer must contain verbatim Sept 27 antiphon');
});

test('extracted verbatim JSON archive covers 4-week psalter, 7-day compline, 12 months, and has zero voice/header artifacts', () => {
  const index = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'index.json'), 'utf8')
  ) as KpvBookIndex;

  assert.equal(Object.keys(index.psalterWeeks).length, 4);
  assert.equal(Object.keys(index.sanctoraleMonths).length, 12);
  assert.equal(index.commons.length, 9);
  assert.equal(index.solemnities.length, 6);

  const compline = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'compline.json'), 'utf8')
  ) as KpvComplineData;
  assert.equal(Object.keys(compline.days).length, 7);
  for (let d = 0; d <= 6; d++) {
    assert.ok(
      compline.days[String(d)]?.sections.length >= 5,
      `Compline day ${d} should have at least 5 sections`
    );
  }

  for (const file of fs.readdirSync(DATA_DIR)) {
    if (!file.endsWith('.json')) continue;
    const raw = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
    assert.equal(/\bBè\s+(?:I|II|1|2)\b/i.test(raw), false, `${file} must not contain Bè I/II`);
    assert.equal(raw.includes('MỤC LỤC'), false, `${file} must not contain MỤC LỤC`);
  }
});

test('Giáo đầu separates ĐC: from Cộng đoàn, Ca vịnh Tv 23 is its own section, and Midday hymns preserve line breaks', () => {
  const psalterW1 = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'psalter-w1.json'), 'utf8')
  ) as KpvPsalterWeekData;

  // 1. Tuesday Morning Prayer: Giáo đầu must put ĐC: in a separate antiphon block, never glued to people
  const tueMorning = psalterW1.days['2'].hours.MORNING_PRAYER ?? [];
  const giaoDau = tueMorning.find((s) => /giáo đầu/i.test(s.title));
  assert.ok(giaoDau, 'Tuesday Morning Prayer must have Giáo đầu section');
  const respBlock = giaoDau.blocks.find((b) => b.type === 'response');
  const antBlock = giaoDau.blocks.find((b) => b.type === 'antiphon');
  assert.ok(respBlock, 'Giáo đầu must have response block');
  assert.equal((respBlock.people ?? '').includes('ĐC'), false, 'Cộng đoàn must not contain inline ĐC:');
  assert.ok(antBlock, 'Giáo đầu must have separate antiphon block');
  assert.equal(antBlock.label, 'ĐC:');

  // 2. Ca vịnh · Tv 23 must be its own section heading with its own ĐC: antiphon block
  const tv23 = tueMorning.find((s) => /ca vịnh.*tv\s*23/i.test(s.title));
  assert.ok(tv23, 'Tuesday Morning Prayer must have Ca vịnh · Tv 23 as its own heading');
  assert.equal(tv23.blocks[0]?.type, 'antiphon');
  assert.equal(tv23.blocks[0]?.label, 'ĐC:');

  // 3. Monday Midday (Terce, Sext, None): Hymns must have multi-line verse blocks, never single-line paragraphs
  for (const hourKey of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
    const secs = psalterW1.days['1'].hours[hourKey] ?? [];
    const hymn = secs.find((s) => /thánh thi/i.test(s.title));
    assert.ok(hymn, `Monday ${hourKey} must have a Thánh Thi section`);
    const verseBlocks = hymn.blocks.filter((b) => b.type === 'verse');
    assert.ok(verseBlocks.length >= 2, `Monday ${hourKey} hymn must have multi-stanza verse blocks`);
    for (const vb of verseBlocks) {
      assert.ok((vb.lines?.length ?? 0) >= 3, `Monday ${hourKey} hymn stanza must keep poetic line breaks`);
    }
  }
});

test('Seasonal lookup, Common of Saints inference, and Proper-over-Psalter merging work seamlessly', () => {
  // Seasonal lookup maps Advent, Ash Wednesday, Holy Week, Easter Octave accurately
  assert.deepEqual(
    resolveSeasonLookup({
      season: 'ADVENT',
      seasonWeek: 1,
      month: 11,
      day: 29,
      dayOfWeek: 0,
      displayedSlug: 'seasonal-default',
    }),
    { seasonKey: 'ADVENT', entryId: 'advent-1' }
  );
  assert.deepEqual(
    resolveSeasonLookup({
      season: 'ADVENT',
      seasonWeek: 3,
      month: 12,
      day: 17,
      dayOfWeek: 4,
      displayedSlug: 'seasonal-default',
    }),
    { seasonKey: 'ADVENT', dayPrefix: 'Ngày 17 tháng 12' }
  );
  assert.deepEqual(
    resolveSeasonLookup({
      season: 'LENT',
      seasonWeek: 0,
      month: 2,
      day: 18,
      dayOfWeek: 3,
      displayedSlug: 'ash-wednesday',
    }),
    { seasonKey: 'LENT', entryId: 'lent-1' }
  );
  assert.deepEqual(
    resolveSeasonLookup({
      season: 'EASTER',
      seasonWeek: 1,
      month: 4,
      day: 5,
      dayOfWeek: 0,
      displayedSlug: 'easter-sunday',
    }),
    { seasonKey: 'EASTER', entryId: 'easter-1' }
  );

  // Common of Saints inference for Vincentian Proper Solemnities/Feasts
  assert.equal(
    inferCommonSlugForCelebration({ slug: 'our-lady-miraculous-medal', title: 'Đức Mẹ Ban Ơn', color: 'WHITE' }),
    'DUC_MARIA'
  );
  assert.equal(
    inferCommonSlugForCelebration({ slug: 'st-john-gabriel-perboyre', title: 'Thánh Gioan Gabriel Perboyre, Tử đạo', color: 'RED' }),
    'THANH_TU_DAO'
  );
  assert.equal(
    inferCommonSlugForCelebration({ slug: 'st-justin-de-jacobis', title: 'Thánh Justin de Jacobis, Giám mục', color: 'WHITE' }),
    'THANH_MUC_TU'
  );
  assert.equal(
    inferCommonSlugForCelebration({ slug: 'st-catherine-laboure', title: 'Thánh nữ Catherine Labouré, Trinh nữ', color: 'WHITE' }),
    'THANH_TRINH_NU'
  );

  // Merging a single Admin-authored Proper Collect onto a 4-Week Psalter hour keeps all psalms and replaces only Lời nguyện
  const basePsalter: HourSectionItem[] = [
    { id: 's1', titleByLang: { vi: 'Thánh thi' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'Hymn' }] } },
    { id: 's2', titleByLang: { vi: 'Ca vịnh · Tv 62' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'Psalm 62' }] } },
    { id: 's3', titleByLang: { vi: 'Lời nguyện' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'Default collect' }] } },
  ];
  const adminProper: HourSectionItem[] = [
    {
      id: 'proper-collect',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lạy Chúa, nhờ lời chuyển cầu của Chân phước Contardo Ferrini...' }] },
    },
  ];
  const merged = mergeCmsProperOverridesIntoBaseSections(basePsalter, adminProper);
  assert.equal(merged.length, 3);
  assert.equal(merged[1].titleByLang.vi, 'Ca vịnh · Tv 62');
  assert.equal(
    merged[2].blocksByLang.vi?.[0]?.text,
    'Lạy Chúa, nhờ lời chuyển cầu của Chân phước Contardo Ferrini...'
  );
});

test('extractPrimarySeasonalHourSections isolates a single coherent hour for Advent II Evening Prayer II (2026-12-06) and all multi-day seasonal chapters', () => {
  const adventData = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'season-advent-christmas.json'), 'utf8')
  ) as KpvSeasonData;
  const advent2 = adventData.entries.find((e) => e.id === 'advent-2');
  assert.ok(advent2, 'advent-2 entry must exist');

  const rawEp2 = advent2.hours.EVENING_PRAYER_2 ?? [];
  assert.ok(rawEp2.length > 20, 'raw advent-2 EVENING_PRAYER_2 contains multi-day sections');

  const cleanEp2 = extractPrimarySeasonalHourSections(rawEp2);
  assert.equal(cleanEp2.length, 10, 'Advent II Sunday Evening Prayer II must have exactly 10 sections');
  assert.match(cleanEp2[0].title, /^Thánh thi/i);
  assert.match(cleanEp2[cleanEp2.length - 1].title, /^Lời Nguyện/i);

  const items = pdfSectionsToHourItems(cleanEp2, 'season-advent-2-EVENING_PRAYER_2');
  const uniqueIds = new Set(items.map((item) => item.id));
  assert.equal(uniqueIds.size, items.length, 'Advent II Evening Prayer II must have 0 duplicate IDs');

  // Verify Lent IV and Easter IV/VI multi-day chapters also cleanly slice to a single hour
  for (const fileName of ['season-advent-christmas.json', 'season-lent.json', 'season-easter.json']) {
    const seasonData = JSON.parse(
      fs.readFileSync(path.join(DATA_DIR, fileName), 'utf8')
    ) as KpvSeasonData;
    for (const entry of seasonData.entries) {
      for (const [hourKey, secs] of Object.entries(entry.hours)) {
        if (!secs || secs.length === 0) continue;
        const sliced = extractPrimarySeasonalHourSections(secs);
        assert.ok(sliced.length >= 1 && sliced.length <= 20, `${fileName} ${entry.id} ${hourKey} should slice to a single hour (got ${sliced.length})`);
        const idSet = new Set(sliced.map((s) => s.id));
        assert.equal(idSet.size, sliced.length, `${fileName} ${entry.id} ${hourKey} must have unique IDs after slicing`);
      }
    }
  }
});

test('pdfSectionsToHourItems, deduplicatePdfSectionIds, and ensureUniqueHourSectionIds guarantee 100% unique React keys across every KPV JSON archive', () => {
  const verifyUnique = (label: string, rawSections: PdfHourSection[]) => {
    const hourItems = pdfSectionsToHourItems(rawSections, label);
    assert.equal(
      new Set(hourItems.map((s) => s.id)).size,
      hourItems.length,
      `pdfSectionsToHourItems must emit unique IDs for ${label}`
    );

    const dedupRaw = deduplicatePdfSectionIds(rawSections);
    assert.equal(
      new Set(dedupRaw.map((s) => s.id)).size,
      dedupRaw.length,
      `deduplicatePdfSectionIds must emit unique IDs for ${label}`
    );
  };

  for (const file of fs.readdirSync(DATA_DIR)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')) as
      | KpvPsalterWeekData
      | KpvComplineData
      | KpvCollectionData
      | KpvSeasonData
      | KpvSanctoraleMonthData;

    if ('days' in raw && raw.days) {
      for (const [dk, d] of Object.entries(raw.days)) {
        if ('sections' in d && Array.isArray(d.sections)) {
          verifyUnique(`${file}-d${dk}`, d.sections);
        }
        if ('hours' in d && d.hours) {
          for (const [h, arr] of Object.entries(d.hours)) {
            if (Array.isArray(arr)) verifyUnique(`${file}-d${dk}-${h}`, arr as PdfHourSection[]);
          }
        }
      }
    }
    if ('items' in raw && raw.items) {
      for (const [slug, item] of Object.entries(raw.items)) {
        for (const [h, arr] of Object.entries(item.hours)) {
          if (arr) verifyUnique(`${file}-${slug}-${h}`, arr);
        }
      }
    }
    if ('entries' in raw && Array.isArray(raw.entries)) {
      for (const entry of raw.entries) {
        for (const [h, arr] of Object.entries(entry.hours)) {
          if (arr) verifyUnique(`${file}-${entry.id}-${h}`, arr);
        }
      }
    }
    if ('entriesByDate' in raw && raw.entriesByDate) {
      for (const [mmdd, list] of Object.entries(raw.entriesByDate)) {
        for (const entry of list) {
          for (const [h, arr] of Object.entries(entry.hours)) {
            if (arr) verifyUnique(`${file}-${mmdd}-${entry.id}-${h}`, arr);
          }
        }
      }
    }
  }

  // Also verify ensureUniqueHourSectionIds deduplicates colliding CMS/custom section IDs
  const dupItems: HourSectionItem[] = [
    { id: 'dup', titleByLang: { vi: 'A' }, blocksByLang: { vi: [] } },
    { id: 'dup', titleByLang: { vi: 'B' }, blocksByLang: { vi: [] } },
    { id: 'dup', titleByLang: { vi: 'C' }, blocksByLang: { vi: [] } },
  ];
  const uniqueItems = ensureUniqueHourSectionIds(dupItems);
  assert.deepEqual(
    uniqueItems.map((i) => i.id),
    ['dup', 'dup--2', 'dup--3']
  );
});

test('resolveVerbatimPdfHourSections resolves liturgically accurate hours across Advent, Christmas, Epiphany, Lent, Easter, First Vespers, Midday, and Compline', async () => {
  const { resolveLiturgicalDay } = await import('../engine/precedence-engine');
  const { resolveVerbatimPdfHourSections } = await import('./kpv-book-loader');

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

  const resolveFor = async (date: string, time: string, activeHour: Parameters<typeof resolveVerbatimPdfHourSections>[0]['activeHour']) => {
    const day = resolveLiturgicalDay({
      instant: new Date(`${date}T${time}:00+07:00`),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    const res = await resolveVerbatimPdfHourSections({ resolvedDay: day, activeHour });
    return { day, res };
  };

  try {
    // 1. Dec 6, 2026 (2nd Sunday of Advent): clean EP2 with Giáo đầu, full Magnificat heading, clean Midday without Saturday spillover
    const dec6Ep2 = await resolveFor('2026-12-06', '16:30', 'EVENING_PRAYER_2');
    assert.ok(dec6Ep2.res);
    assert.equal(dec6Ep2.res.sections.length, 11);
    assert.equal(dec6Ep2.res.sections[0].titleByLang.vi, 'Giáo đầu');
    const dec6Mag = dec6Ep2.res.sections.find(
      (s) => s.titleByLang.vi === 'Thánh ca Tin Mừng “Linh hồn tôi ngợi khen Đức Chúa” (Magnificat)'
    );
    assert.ok(dec6Mag, 'Magnificat title must be unified cleanly without line breaks');
    assert.equal(dec6Mag.citation, 'Lc 1,46-55');
    assert.equal(
      dec6Mag.blocksByLang.vi.some((b) =>
        /chúa["”]?\s*\(?magnificat\)?/i.test(b.text ?? b.lines?.join(' ') ?? '')
      ),
      false,
      'Magnificat body must not contain stray Chúa" (Magnificat) line'
    );
    assert.equal(dec6Ep2.res.sourceLabel.includes('Kinh Chiều I'), false);

    const dec6Sext = await resolveFor('2026-12-06', '12:00', 'MIDDAY_SEXT');
    assert.ok(dec6Sext.res);
    assert.ok(dec6Sext.res.sections.length <= 7, 'Advent Sunday Midday must not contain 11 mashed Saturday sections');
    const dec6CollectIdx = dec6Sext.res.sections.findIndex((s) => /lời nguyện/i.test(s.titleByLang.vi));
    const dec6KetThucIdx = dec6Sext.res.sections.findIndex((s) => /^kết thúc/i.test(s.titleByLang.vi));
    assert.ok(dec6CollectIdx >= 0 && (dec6KetThucIdx < 0 || dec6CollectIdx < dec6KetThucIdx), 'Midday Lời nguyện must precede Kết thúc');

    // 2. Dec 7, 2026 08:00 (St. Ambrose Memorial in Early Advent): synchronized Common of Pastors + Monday W2 Psalter psalmody + Ambrose collect
    const dec7Mp = await resolveFor('2026-12-07', '08:00', 'MORNING_PRAYER');
    assert.ok(dec7Mp.res);
    assert.match(dec7Mp.res.sourceLabel, /Thánh Ambrôsiô.*Phần Chung Các Thánh Mục Tử.*Ca vịnh Thánh Vịnh Tuần II/i);
    assert.ok(
      dec7Mp.res.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /Amrôxiô|Ambrôsiô/i.test(b.text ?? ''))
      ),
      'St. Ambrose Memorial must apply St. Ambrose proper collect'
    );

    // 3. Dec 7, 2026 18:30 (First Vespers Eve of Dec 8 Immaculate Conception): advances lookup to 12-08 (NOT 12-07 St. Ambrose!)
    const dec7Ep1 = await resolveFor('2026-12-07', '18:30', 'EVENING_PRAYER_1');
    assert.ok(dec7Ep1.res);
    assert.equal(dec7Ep1.day.isFirstVespersActive, true);
    assert.match(dec7Ep1.res.sourceLabel, /Vô Nhiễm.*\(8\/12\)/i);
    assert.ok(
      dec7Ep1.res.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /cung điện xứng đáng/i.test(b.text ?? ''))
      ),
      'Dec 7 evening First Vespers must render Dec 8 Immaculate Conception collect'
    );

    // 4. Dec 8, 2026 (Immaculate Conception): Midday Sext & None inherit 3 Gradual Psalms + Collect
    for (const h of ['MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
      const dec8Mid = await resolveFor('2026-12-08', '12:00', h);
      assert.ok(dec8Mid.res);
      assert.ok(dec8Mid.res.sections.some((s) => /Tv 119/i.test(s.titleByLang.vi)), `Dec 8 ${h} must include Tv 119`);
      assert.ok(dec8Mid.res.sections.some((s) => /Lời nguyện/i.test(s.titleByLang.vi)), `Dec 8 ${h} must include Lời nguyện`);
    }

    // 5. Dec 17, 2026 (O-Antiphon weekday): complete 12-section Morning Prayer without duplicated psalms
    const dec17Mp = await resolveFor('2026-12-17', '08:00', 'MORNING_PRAYER');
    assert.ok(dec17Mp.res);
    assert.equal(dec17Mp.res.sections.length, 12);
    assert.ok(dec17Mp.res.sections.some((s) => /Lời nguyện/i.test(s.titleByLang.vi)));

    // 6. Dec 25, 2026 (Christmas Day): maps to advent-44 with verbatim Christmas collect and 3 distinct Midday readings
    const dec25Mp = await resolveFor('2026-12-25', '09:00', 'MORNING_PRAYER');
    assert.ok(dec25Mp.res);
    assert.ok(
      dec25Mp.res.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /Ngôi Lời nhập thể/i.test(b.text ?? ''))
      ),
      'Christmas Day must resolve advent-44 verbatim Christmas text'
    );
    const dec25Terce = await resolveFor('2026-12-25', '09:00', 'MIDDAY_TERCE');
    const dec25Sext = await resolveFor('2026-12-25', '12:00', 'MIDDAY_SEXT');
    const dec25None = await resolveFor('2026-12-25', '15:00', 'MIDDAY_NONE');
    assert.ok(dec25Terce.res && dec25Sext.res && dec25None.res);
    assert.ok(dec25Terce.res.sections.some((s) => s.titleByLang.vi === 'Lời Chúa' && /Tt 2,11-12/i.test(s.citation ?? '')));
    assert.ok(dec25Sext.res.sections.some((s) => s.titleByLang.vi === 'Lời Chúa' && /1Ga 4,9/i.test(s.citation ?? '')));
    assert.ok(dec25None.res.sections.some((s) => s.titleByLang.vi === 'Lời Chúa' && /Cv 10,36/i.test(s.citation ?? '')));

    // 7. Jan 4, 2026 (Epiphany): maps to advent-46 with Epiphany collect & clean EP2 without Monday spillover
    const jan4Ep2 = await resolveFor('2026-01-04', '18:00', 'EVENING_PRAYER_2');
    assert.ok(jan4Ep2.res);
    assert.equal(jan4Ep2.res.sections.some((s) => /Tv 30 \(31\)/i.test(s.titleByLang.vi)), false);
    assert.ok(
      jan4Ep2.res.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /ngôi sao chỉ đường/i.test(b.text ?? ''))
      )
    );

    // 8. Feb 18, 2026 (Ash Wednesday) & Feb 22, 2026 (1st Sunday of Lent): omit Halêluia in Giáo đầu & include Lent Collect
    const ashWed = await resolveFor('2026-02-18', '09:00', 'MORNING_PRAYER');
    assert.ok(ashWed.res);
    assert.ok(
      ashWed.res.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /ăn chay hãm mình/i.test(b.text ?? ''))
      ),
      'Ash Wednesday must resolve lent-1 verbatim collect'
    );

    const lent1Ep2 = await resolveFor('2026-02-22', '18:00', 'EVENING_PRAYER_2');
    assert.ok(lent1Ep2.res);
    const lentOpeningText = lent1Ep2.res.sections[0].blocksByLang.vi
      .map((b) => `${b.leader ?? ''} ${b.people ?? ''} ${b.text ?? ''}`)
      .join(' ');
    assert.equal(/halêluia/i.test(lentOpeningText), false, 'Lent Giáo đầu must omit Halêluia');
    assert.ok(
      lent1Ep2.res.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /bốn mươi ngày chay tịnh/i.test(b.text ?? ''))
      ),
      '1st Sunday of Lent Evening Prayer II must inherit Lent Sunday proper collect'
    );

    // 9. Friday Night Prayer (Compline): clean sourceLabel (no double "Kinh Tối") & no trailing Thánh thi after Kết thúc
    const friCompline = await resolveFor('2026-05-15', '21:00', 'NIGHT_PRAYER');
    assert.ok(friCompline.res);
    assert.equal(/Kinh Tối\s+Kinh Tối/i.test(friCompline.res.sourceLabel), false);
    assert.match(friCompline.res.sections[friCompline.res.sections.length - 1].titleByLang.vi, /^Kết thúc/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('KPV book loader evicts failed, HTML-fallback, and schema-invalid fetches so retries recover cleanly', async () => {
  const { clearKpvBookMemoryCache, loadCompline, loadSeason } = await import('./kpv-book-loader');
  const originalFetch = globalThis.fetch;

  try {
    clearKpvBookMemoryCache();

    // 1. Transient network rejection must NOT poison cache
    let calls = 0;
    globalThis.fetch = (async () => {
      calls += 1;
      if (calls === 1) throw new Error('Simulated offline network failure');
      if (calls === 2) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }),
          json: async () => ({ days: {} }),
        } as unknown as Response;
      }
      if (calls === 3) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ invalid: true }),
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          title: 'Kinh Tối',
          days: { '0': { dayOfWeek: 0, dayName: 'Chúa Nhật', sections: [] } },
        }),
      } as unknown as Response;
    }) as typeof fetch;

    await assert.rejects(() => loadCompline(), /Simulated offline/);
    await assert.rejects(() => loadCompline(), /Unexpected HTML/);
    await assert.rejects(() => loadCompline(), /Invalid KPV book schema/);

    const recovered = await loadCompline();
    assert.equal(recovered.title, 'Kinh Tối');
    assert.equal(calls, 4);

    // 2. Subsequent call hits cache (no extra fetch)
    const cached = await loadCompline();
    assert.equal(cached.title, 'Kinh Tối');
    assert.equal(calls, 4);

    // 3. Invalid season schema is rejected and evicted
    globalThis.fetch = (async () =>
      ({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ season: 'ADVENT', entries: 'not-an-array' }),
      }) as unknown as Response) as typeof fetch;
    await assert.rejects(() => loadSeason('ADVENT'), /Invalid KPV book schema/);
  } finally {
    clearKpvBookMemoryCache();
    globalThis.fetch = originalFetch;
  }
});

test('Liturgy supplement and override helpers safely tolerate malformed CMS sections without throwing', async () => {
  const { mergeCmsProperOverridesIntoBaseSections } = await import('./kpv-book-loader');
  const {
    applyMiddaySupplementsToHourItems,
    applyComplineHymnSelectionToHourItems,
    applyComplineMarianAndResponsoryToHourItems,
  } = await import('../data/hour-supplements');
  const { applyInvitatoryPsalmSelectionToHourItems } = await import('../data/invitatory-psalms');

  const malformed: HourSectionItem[] = [
    null as unknown as HourSectionItem,
    { id: 'bad-1' } as unknown as HourSectionItem,
    { id: 'gd', titleByLang: { vi: 'Giáo đầu' }, blocksByLang: {} },
    { id: 'hymn', titleByLang: { vi: 'Thánh thi' } } as unknown as HourSectionItem,
    { id: 'kt', titleByLang: { vi: 'Kết thúc' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'Amen.' }] } },
  ];

  const merged = mergeCmsProperOverridesIntoBaseSections(malformed, [
    { id: 'bad-proper' } as unknown as HourSectionItem,
  ]);
  assert.ok(Array.isArray(merged) && merged.length > 0);

  const midday = applyMiddaySupplementsToHourItems(malformed, 'MIDDAY_TERCE');
  assert.ok(midday.some((s) => /Thánh Thi/i.test(s.titleByLang.vi ?? '')));

  const inv = applyInvitatoryPsalmSelectionToHourItems(malformed, '94', true);
  assert.ok(inv.invitatoryPsalmSectionId);

  const complineHymn = applyComplineHymnSelectionToHourItems(malformed, '1', true);
  assert.ok(complineHymn.complineHymnSectionId);

  const complineMarian = applyComplineMarianAndResponsoryToHourItems(malformed, 'salve', true, false);
  assert.ok(complineMarian.complineMarianSectionId);
});

test('Commemoration Mode preserves 100% of seasonal hour and only appends Saint Collect (plus Reading II in Office of Readings)', async () => {
  // 1. Unit test for appendCommemorationToSeasonalHour (Morning Prayer)
  const seasonalMorning: PdfHourSection[] = [
    { id: 'gd', title: 'Giáo đầu', blocks: [{ type: 'paragraph', text: 'Lạy Chúa trời...' }] },
    { id: 'hymn', title: 'Thánh thi', blocks: [{ type: 'verse', lines: ['Mùa Vọng câu 1', 'Mùa Vọng câu 2'] }] },
    { id: 'ps1', title: 'Ca vịnh · Tv 50', blocks: [{ type: 'paragraph', text: 'Nội dung Tv 50' }] },
    { id: 'collect', title: 'Lời nguyện', blocks: [{ type: 'paragraph', text: 'Lời nguyện chính của ngày thường Mùa Vọng.' }] },
    { id: 'end', title: 'Kết thúc', blocks: [{ type: 'paragraph', text: 'Xin Chúa chúc lành.' }] },
  ];
  const saintCollect: PdfHourSection = {
    id: 'st-collect',
    title: 'Lời nguyện',
    blocks: [{ type: 'paragraph', text: 'Lạy Chúa, Chúa đã ban cho thánh Phêrô Canisiô...' }],
  };

  const mergedMorning = appendCommemorationToSeasonalHour({
    seasonalSections: seasonalMorning,
    activeHour: 'MORNING_PRAYER',
    saintTitle: 'Thánh Phêrô Canisiô',
    commemorationCollect: saintCollect,
  });

  // Original seasonal sections remain completely intact
  assert.equal(mergedMorning.length, seasonalMorning.length + 1);
  assert.equal(mergedMorning[1].title, 'Thánh thi');
  assert.equal(mergedMorning[3].title, 'Lời nguyện');
  assert.equal(mergedMorning[3].blocks[0]?.text, 'Lời nguyện chính của ngày thường Mùa Vọng.');
  // Commemoration Collect is inserted right after seasonal Lời nguyện and before Kết thúc
  assert.equal(mergedMorning[4].title, 'Lời nguyện Kỷ niệm · Thánh Phêrô Canisiô');
  assert.ok(
    mergedMorning[4].blocks.some((b) => (b.text ?? '').includes('thánh Phêrô Canisiô')),
    'Commemoration collect text must be appended'
  );
  assert.equal(mergedMorning[5].title, 'Kết thúc');

  // 2. NIGHT_PRAYER is never altered by Commemoration Mode
  const unchangedCompline = appendCommemorationToSeasonalHour({
    seasonalSections: seasonalMorning,
    activeHour: 'NIGHT_PRAYER',
    saintTitle: 'Thánh Phêrô Canisiô',
    commemorationCollect: saintCollect,
  });
  assert.equal(unchangedCompline.length, seasonalMorning.length);

  // 3. OFFICE_OF_READINGS appends Reading II (+ Responsory II) before Lời nguyện AND Commemoration Collect after Lời nguyện
  const seasonalOor: PdfHourSection[] = [
    { id: 'r1', title: 'Bài đọc I', blocks: [{ type: 'paragraph', text: 'Bài đọc I Mùa Chay' }] },
    { id: 'col', title: 'Lời nguyện', blocks: [{ type: 'paragraph', text: 'Lời nguyện Mùa Chay.' }] },
  ];
  const saintR2: PdfHourSection = {
    id: 'st-r2',
    title: 'Bài đọc II',
    blocks: [{ type: 'paragraph', text: 'Trích thư thánh Phêrô Canisiô.' }],
  };
  const saintResp2: PdfHourSection = {
    id: 'st-resp2',
    title: 'Xướng đáp',
    blocks: [{ type: 'response', leader: 'X. ...', people: 'Đ. ...' }],
  };
  const mergedOor = appendCommemorationToSeasonalHour({
    seasonalSections: seasonalOor,
    activeHour: 'OFFICE_OF_READINGS',
    saintTitle: 'Thánh Phêrô Canisiô',
    commemorationCollect: saintCollect,
    commemorationReading2: saintR2,
    commemorationResponsory2: saintResp2,
  });
  assert.equal(mergedOor.map((s) => s.title).join(' | '), [
    'Bài đọc I',
    'Bài đọc II · Kỷ niệm Thánh Phêrô Canisiô',
    'Xướng đáp · Kỷ niệm Thánh Phêrô Canisiô',
    'Lời nguyện',
    'Lời nguyện Kỷ niệm · Thánh Phêrô Canisiô',
  ].join(' | '));

  // 4. appendCommemorationToHourItems upgrades an existing Commemoration Collect without duplication
  const baseItems = pdfSectionsToHourItems(mergedMorning, 'comm-test');
  const upgradedItems = appendCommemorationToHourItems({
    sections: baseItems,
    activeHour: 'MORNING_PRAYER',
    saintTitle: 'Thánh Phêrô Canisiô',
    lang: 'vi',
    collectBlocks: [{ type: 'paragraph', text: 'Lời nguyện từ Sách Lễ Vinh Sơn.' }],
  });
  const commCollects = upgradedItems.filter((s) => /Lời nguyện Kỷ niệm/i.test(s.titleByLang.vi));
  assert.equal(commCollects.length, 1, 'Upgrading commemoration collect must not duplicate section');
  assert.ok(
    commCollects[0].blocksByLang.vi.some((b) => (b.text ?? '').includes('Sách Lễ Vinh Sơn')),
    'Upgraded commemoration collect must use the new proper text'
  );

  // 5. Integration test with real KPV JSON files on Dec 21, 2026 (Advent + St. Peter Canisius) & Mar 7, 2026 (Lent + Sts. Perpetua & Felicity)
  const { resolveLiturgicalDay } = await import('../engine/precedence-engine');
  const { resolveVerbatimPdfHourSections } = await import('./kpv-book-loader');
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
    const dec21 = resolveLiturgicalDay({
      instant: new Date('2026-12-21T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    const seasonalRes = await resolveVerbatimPdfHourSections({
      resolvedDay: dec21,
      activeHour: 'MORNING_PRAYER',
      isSeasonalOption: true,
    });
    const commRes = await resolveVerbatimPdfHourSections({
      resolvedDay: dec21,
      activeHour: 'MORNING_PRAYER',
      isCommemorationOption: true,
      commemorationSlug: 'st-peter-canisius',
      commemorationTitle: 'Thánh Phêrô Canisiô',
    });
    assert.ok(seasonalRes && commRes);
    assert.equal(
      commRes.sections.length,
      seasonalRes.sections.length + 1,
      'Dec 21 Commemoration Morning Prayer must preserve all seasonal sections and add exactly 1 Commemoration Collect'
    );
    assert.ok(
      commRes.sections.some((s) => /^Lời nguyện Kỷ niệm · Thánh Phêrô Canisiô$/i.test(s.titleByLang.vi)),
      'Dec 21 Commemoration Morning Prayer must append Lời nguyện Kỷ niệm · Thánh Phêrô Canisiô'
    );
    assert.ok(
      commRes.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /Phêrô Canixiô|Phêrô Canisiô/i.test(b.text ?? ''))
      ),
      'Dec 21 Commemoration Collect must contain St. Peter Canisius prayer from sanctorale-12.json'
    );

    const mar7 = resolveLiturgicalDay({
      instant: new Date('2026-03-07T08:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: [],
      branchOverrides: [],
      ranks: {},
      languageCode: 'vi',
    });
    const mar7Comm = await resolveVerbatimPdfHourSections({
      resolvedDay: mar7,
      activeHour: 'MORNING_PRAYER',
      isCommemorationOption: true,
      commemorationSlug: 'sts-perpetua-and-felicity',
      commemorationTitle: 'Thánh nữ Pêpêtua và Thánh nữ Phêlixita',
    });
    assert.ok(mar7Comm);
    assert.ok(
      mar7Comm.sections.some((s) => /Lời nguyện Kỷ niệm/i.test(s.titleByLang.vi)),
      'Mar 7 Lent Commemoration must append Lời nguyện Kỷ niệm'
    );
    assert.ok(
      mar7Comm.sections.some((s) =>
        s.blocksByLang.vi.some((b) => /Pêpêtua|Phêlixita/i.test(b.text ?? ''))
      ),
      'Mar 7 Lent Commemoration must include verbatim Sts. Perpetua & Felicity collect'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});



