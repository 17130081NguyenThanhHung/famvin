import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMissalDraftFromCommon,
  buildUnifiedVincentianMissalEntries,
  deleteUnifiedVincentianSaintFromCms,
  extractSaintLiturgyHoursFromCms,
  findMissalEntryBySlug,
  findTodayVincentianMissalEntry,
  upsertUnifiedVincentianSaintInCms,
} from './vincentian-saint-sync';
import { deleteEntityFromCmsState, type PersistentCmsState } from './cms-persistence';
import { makeVincentianLayerKey } from './liturgical-slot-inheritance';
import {
  INITIAL_BRANCHES,
  INITIAL_CELEBRATIONS,
  INITIAL_HOURS_CONTENT,
  INITIAL_LANGUAGES,
  INITIAL_MASS_CONTENT,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
  INITIAL_UI_TRANSLATIONS,
} from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';
import {
  INITIAL_BOOKS,
  INITIAL_PRAYERS,
  INITIAL_PROVINCES,
  INITIAL_SUPERIORS,
} from '../data/heritage-seed';
import type { SaintProfile } from '../types/heritage';

function buildSeedCmsState(): PersistentCmsState {
  return {
    version: 1,
    isInitialized: true,
    deletedIds: [],
    languages: INITIAL_LANGUAGES,
    customFonts: [],
    branches: INITIAL_BRANCHES,
    ranks: INITIAL_RANKS,
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
    hoursContent: INITIAL_HOURS_CONTENT,
    hourSlotOverrides: {},
    celebrationCommonRefs: {},
    massContent: INITIAL_MASS_CONTENT,
    saints: INITIAL_SAINTS,
    books: INITIAL_BOOKS,
    prayers: INITIAL_PRAYERS,
    superiors: INITIAL_SUPERIORS,
    provinces: INITIAL_PROVINCES,
    uiTranslations: INITIAL_UI_TRANSLATIONS,
    pageBanners: {},
    moduleVisibility: {
      liturgyHours: true,
      massReadings: true,
      heritageLibrary: true,
      heritageSaints: true,
      heritageSuperiors: true,
      heritageProvinces: true,
      vincentianPrayers: true,
    },
  };
}

test('3-Way Sync Create: Adding a new Vincentian Saint syncs Heritage, Liturgy of the Hours, and Missal with automatic Common of Saints fallback', () => {
  const baseCms = buildSeedCmsState();
  const newSaint: SaintProfile = {
    id: 'saint-test-vincentian-missionary',
    slug: 'chan-phuoc-thu-nghiem-vinh-son',
    canonizationRank: 'BLESSED',
    branchCode: 'CM',
    countryCode: 'VN',
    feastMonth: 10,
    feastDay: 15,
    liturgicalRankCode: 'OPT_MEMORIAL',
    liturgicalColor: 'WHITE',
    commonOfSaints: 'THANH_MUC_TU',
    translations: {
      vi: {
        fullName: 'Chân phước Giuse Thử Nghiệm',
        religiousTitle: 'Linh mục Tu hội Truyền giáo',
        countryName: 'Việt Nam',
        famousQuote: '“Phục vụ người nghèo là phục vụ Đức Kitô.”',
        shortBio: 'Chứng nhân bác ái Vinh Sơn.',
        fullBiography: 'Tiểu sử mẫu kiểm thử đồng bộ 3 chiều.',
      },
      en: {
        fullName: 'Bl. Joseph Test Missionary',
        religiousTitle: 'Priest of the Congregation of the Mission',
        countryName: 'Vietnam',
        famousQuote: '“To serve the poor is to serve Christ.”',
        shortBio: 'Vincentian witness.',
        fullBiography: 'Sample biography for 3-way sync test.',
      },
    },
  };

  const nextCms = upsertUnifiedVincentianSaintInCms(baseCms, newSaint);

  // 1. Appears in Heritage (`cms.saints`)
  const createdSaint = nextCms.saints.find((s) => s.id === newSaint.id);
  assert.ok(createdSaint, 'New saint must appear in cms.saints');
  assert.equal(createdSaint.feastMonth, 10);
  assert.equal(createdSaint.feastDay, 15);
  assert.ok(createdSaint.celebrationSlug, 'New saint must receive a linked celebrationSlug');

  // 2. Creates & activates linked CelebrationRecord in Liturgy of the Hours (`cms.celebrations`)
  const linkedCel = nextCms.celebrations.find((c) => c.linkedSaintIds.includes(newSaint.id));
  assert.ok(linkedCel, 'Must create linked CelebrationRecord in cms.celebrations');
  assert.equal(linkedCel.calendarScope, 'VINCENTIAN_FAMILY');
  assert.equal(linkedCel.fixedMonth, 10);
  assert.equal(linkedCel.fixedDay, 15);
  assert.equal(linkedCel.baseRankCode, 'OPT_MEMORIAL');
  assert.equal(linkedCel.liturgicalColor, 'WHITE');
  assert.equal(linkedCel.translations.vi?.title, 'Chân phước Giuse Thử Nghiệm');
  assert.equal(nextCms.celebrationCommonRefs?.[linkedCel.slug], 'THANH_MUC_TU');

  // 3. Automatically appears in Vincentian Missal with Common of Saints fallback
  const missalEntries = buildUnifiedVincentianMissalEntries({
    saints: nextCms.saints,
    celebrations: nextCms.celebrations,
    ranks: nextCms.ranks,
    lang: 'vi',
  });
  const entry = missalEntries.find((e) => e.saintId === newSaint.id);
  assert.ok(entry, 'New saint must immediately appear in Vincentian Missal');
  assert.equal(entry.dataSource, 'COMMON_FALLBACK');
  assert.equal(entry.commonCode, 'THANH_MUC_TU');
  assert.equal(entry.ddmm, '15/10');
  const collectPart = entry.massParts.find((p) => p.partType === 'COLLECT');
  assert.ok(collectPart, 'Common fallback must provide Collect');
  assert.ok(
    (collectPart.paragraphs ?? []).join(' ').includes('Chân phước Giuse Thử Nghiệm'),
    'Common fallback Collect must interpolate the Saint name'
  );
  assert.ok(
    entry.massParts.some((p) => p.partType === 'FIRST_READING'),
    'Common fallback must include First Reading'
  );
  assert.ok(
    entry.massParts.some((p) => p.partType === 'GOSPEL'),
    'Common fallback must include Gospel'
  );

  // Today auto-selector finds it on 2026-10-15
  const todayHit = findTodayVincentianMissalEntry(missalEntries, '2026-10-15');
  assert.equal(todayHit?.saintId, newSaint.id);
});

test('3-Way Sync Update: Updating date, rank, color, Hours propers, and Missal propers propagates everywhere', () => {
  const baseCms = buildSeedCmsState();
  const initialSaint: SaintProfile = {
    id: 'saint-test-update',
    slug: 'thanh-tu-dao-thu-nghiem',
    canonizationRank: 'SAINT',
    branchCode: 'CM',
    countryCode: 'FR',
    feastMonth: 3,
    feastDay: 10,
    translations: {
      vi: {
        fullName: 'Thánh Phêrô Thử Nghiệm',
        religiousTitle: 'Linh mục',
        countryName: 'Pháp',
        famousQuote: '',
        shortBio: '',
        fullBiography: '',
      },
    },
  };

  const afterCreate = upsertUnifiedVincentianSaintInCms(baseCms, initialSaint);
  const created = afterCreate.saints.find((s) => s.id === initialSaint.id)!;

  // Update date, rank, color, Tab 2 Hours propers, and Tab 3 Missal propers
  const updatedSaint: SaintProfile = {
    ...created,
    feastMonth: 8,
    feastDay: 22,
    liturgicalRankCode: 'FEAST',
    liturgicalColor: 'RED',
    commonOfSaints: 'THANH_TU_DAO',
    liturgyHours: {
      morningAntiphonByLang: { vi: 'Điệp ca Benedictus riêng cho Thánh Phêrô Tử Đạo.' },
      reading2Citation: 'Trích thư Thánh Phêrô Tử Đạo',
      reading2ByLang: { vi: '<p>Nội dung Bài đọc II riêng cho Kinh Sách.</p>' },
      collectByLang: { vi: 'Lạy Chúa, xin ban ơn kiên trung như Thánh Phêrô Tử Đạo.' },
    },
    missal: {
      commonFallback: 'THANH_TU_DAO',
      entranceAntiphonCitation: 'Kh 7, 14',
      entranceAntiphonByLang: { vi: 'Ca nhập lễ riêng đã biên tập.' },
      collectByLang: { vi: '<p>Lời nguyện nhập lễ riêng cho <span style="color:#991B1B">Thánh Phêrô Tử Đạo</span>.</p>' },
      gospelCitation: 'Ga 12, 24-26',
      gospelByLang: { vi: 'Nếu hạt lúa gieo vào lòng đất mà chết đi, nó mới sinh nhiều bông hạt.' },
    },
  };

  const afterUpdate = upsertUnifiedVincentianSaintInCms(afterCreate, updatedSaint);

  // Check Celebration sync
  const cel = afterUpdate.celebrations.find((c) => c.linkedSaintIds.includes(initialSaint.id))!;
  assert.equal(cel.fixedMonth, 8);
  assert.equal(cel.fixedDay, 22);
  assert.equal(cel.baseRankCode, 'FEAST');
  assert.equal(cel.liturgicalColor, 'RED');

  // Check Liturgy of the Hours slot overrides sync
  const layerKey = makeVincentianLayerKey(cel.slug);
  const layer = afterUpdate.hourSlotOverrides?.[layerKey];
  assert.ok(layer, 'Hour slot override layer must be written');
  assert.equal(
    layer.MORNING_PRAYER?.slot_gospel_canticle?.textByLang?.vi,
    'Điệp ca Benedictus riêng cho Thánh Phêrô Tử Đạo.'
  );
  assert.equal(layer.OFFICE_OF_READINGS?.slot_reading_2?.citation, 'Trích thư Thánh Phêrô Tử Đạo');
  assert.equal(
    layer.EVENING_PRAYER_2?.slot_prayer?.textByLang?.vi,
    'Lạy Chúa, xin ban ơn kiên trung như Thánh Phêrô Tử Đạo.'
  );

  // Extracting Hours back for Admin Tab 2 round-trips cleanly
  const extracted = extractSaintLiturgyHoursFromCms(
    afterUpdate.saints.find((s) => s.id === initialSaint.id)!,
    afterUpdate.celebrations,
    afterUpdate.hourSlotOverrides
  );
  assert.equal(extracted.reading2Citation, 'Trích thư Thánh Phêrô Tử Đạo');

  // Check Vincentian Missal sync & PROPER_CMS priority
  const entries = buildUnifiedVincentianMissalEntries({
    saints: afterUpdate.saints,
    celebrations: afterUpdate.celebrations,
    ranks: afterUpdate.ranks,
    lang: 'vi',
  });
  const entry = entries.find((e) => e.saintId === initialSaint.id)!;
  assert.equal(entry.dataSource, 'PROPER_CMS');
  assert.equal(entry.ddmm, '22/08');
  assert.equal(entry.liturgicalColor, 'RED');
  assert.equal(entry.rankCode, 'FEAST');
  const collectPart = entry.massParts.find((p) => p.partType === 'COLLECT');
  assert.ok(collectPart?.richHtml?.includes('#991B1B'), 'Admin rich liturgical crimson HTML must be preserved');
  assert.ok(
    afterUpdate.massContent[cel.slug]?.some((m) => m.partType === 'GOSPEL'),
    'Custom Missal readings must also sync to cms.massContent'
  );
});

test('3-Way Cascading Delete: Deleting a Saint removes it across Heritage, Liturgy of the Hours, and Missal with zero orphans', () => {
  const baseCms = buildSeedCmsState();
  const customSaint: SaintProfile = {
    id: 'saint-test-delete-me',
    slug: 'thanh-can-xoa',
    canonizationRank: 'BLESSED',
    branchCode: 'DC',
    countryCode: 'FR',
    feastMonth: 6,
    feastDay: 18,
    liturgyHours: {
      collectByLang: { vi: 'Lời nguyện riêng tạm thời.' },
    },
    missal: buildMissalDraftFromCommon('THANH_NU', 'Chân phước Cần Xóa', 'vi'),
    translations: {
      vi: {
        fullName: 'Chân phước Cần Xóa',
        religiousTitle: 'Nữ Tử Bác Ái',
        countryName: 'Pháp',
        famousQuote: '',
        shortBio: '',
        fullBiography: '',
      },
    },
  };

  const withSaint = upsertUnifiedVincentianSaintInCms(baseCms, customSaint);
  const createdCel = withSaint.celebrations.find((c) => c.linkedSaintIds.includes(customSaint.id))!;
  assert.ok(createdCel);

  // Delete via `deleteEntityFromCmsState(..., 'saints', id)` (the exact path used by Admin UI)
  const afterDelete = deleteEntityFromCmsState(withSaint, 'saints', customSaint.id);

  assert.equal(
    afterDelete.saints.some((s) => s.id === customSaint.id),
    false,
    'Deleted saint must be gone from Heritage'
  );
  assert.equal(
    afterDelete.celebrations.some((c) => c.id === createdCel.id),
    false,
    'Exclusive linked celebration must be cascade-deleted from Liturgy of the Hours'
  );
  assert.equal(
    afterDelete.hourSlotOverrides?.[makeVincentianLayerKey(createdCel.slug)],
    undefined,
    'Hour slot overrides must be cleaned up with zero orphans'
  );
  assert.equal(
    afterDelete.massContent[createdCel.slug],
    undefined,
    'Mass content must be cleaned up with zero orphans'
  );
  assert.ok(
    afterDelete.deletedIds?.includes(customSaint.id) &&
      afterDelete.deletedIds?.includes(createdCel.id),
    'Both Saint ID and Celebration ID must be tombstoned for cloud sync'
  );

  const missalEntries = buildUnifiedVincentianMissalEntries({
    saints: afterDelete.saints,
    celebrations: afterDelete.celebrations,
    lang: 'vi',
  });
  assert.equal(
    missalEntries.some((e) => e.saintId === customSaint.id),
    false,
    'Deleted saint must disappear immediately from Vincentian Missal'
  );
});

test('Group celebration protection: Deleting one saint in a shared group celebration preserves surviving sibling saints', () => {
  const baseCms = buildSeedCmsState();
  const groupCel = baseCms.celebrations.find((c) => c.linkedSaintIds.length >= 2);
  assert.ok(groupCel, 'Seed data should include at least one group celebration');
  const [firstSiblingId, secondSiblingId] = groupCel.linkedSaintIds;

  const afterDelete = deleteUnifiedVincentianSaintFromCms(baseCms, firstSiblingId);
  const survivingCel = afterDelete.celebrations.find((c) => c.id === groupCel.id);
  assert.ok(survivingCel, 'Shared group celebration must survive when other sibling saints remain');
  assert.equal(survivingCel.linkedSaintIds.includes(firstSiblingId), false);
  assert.equal(survivingCel.linkedSaintIds.includes(secondSiblingId), true);
});

test('Scope & chronological order invariant: Vincentian Missal lists ONLY Vincentian Family saints sorted Jan -> Dec and resolves localized slugs', () => {
  const cms = buildSeedCmsState();
  const entries = buildUnifiedVincentianMissalEntries({
    saints: cms.saints,
    celebrations: cms.celebrations,
    ranks: cms.ranks,
    lang: 'vi',
  });

  assert.equal(entries.length, cms.saints.length);
  for (let i = 1; i < entries.length; i += 1) {
    const prev = entries[i - 1];
    const curr = entries[i];
    const prevKey = prev.feastMonth * 100 + prev.feastDay;
    const currKey = curr.feastMonth * 100 + curr.feastDay;
    assert.ok(prevKey <= currKey, `Entries must be chronological Jan -> Dec (${prev.ddmm} <= ${curr.ddmm})`);
  }

  // Cross-language slug resolution works for both Vietnamese and English slugs
  const vincentVi = findMissalEntryBySlug(entries, 'thanh-vinh-son-phaolo');
  const vincentEn = findMissalEntryBySlug(entries, 'st-vincent-de-paul');
  assert.equal(vincentVi?.saintId, 'saint-vincent-de-paul');
  assert.equal(vincentEn?.saintId, 'saint-vincent-de-paul');
});
