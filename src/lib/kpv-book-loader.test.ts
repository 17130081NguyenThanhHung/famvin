import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  inferCommonSlugForCelebration,
  mergeCmsProperOverridesIntoBaseSections,
  mergeMemorialWithBaseHour,
  parseLocalDateParts,
  pdfSectionsToHourItems,
  resolveCommonSlugFromRef,
  resolveSeasonLookup,
  type KpvBookIndex,
  type KpvComplineData,
  type KpvPsalterWeekData,
  type KpvSanctoraleMonthData,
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
  assert.match(vincent.title, /Vinhsơn Phaolô/i);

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
    collect.blocksByLang.vi.some((b) => (b.text ?? '').includes('thánh Vinhsơn Phaolô linh mục')),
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
