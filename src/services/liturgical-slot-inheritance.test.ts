import test from 'node:test';
import assert from 'node:assert/strict';
import type { HourSectionItem, HourSlotOverridesBundle } from '../types/liturgy';
import {
  applyResolvedSlotsToHourSections,
  clearSlotOverrideSparse,
  cloneHourSlotsBetweenLayers,
  extractSlotsFromHourSections,
  getApplicableSlotsForHour,
  inferDefaultCommonOfSaints,
  makeCommonLayerKey,
  makeFeastLayerKey,
  makePsalterLayerKey,
  makeSeasonLayerKey,
  makeVincentianLayerKey,
  resolveHourSlotsWithInheritance,
  sanitizeCelebrationCommonRefs,
  sanitizeHourSlotOverrides,
  setSlotOverrideSparse,
  type InheritanceLayerInput,
} from './liturgical-slot-inheritance';

test('4-layer inheritance resolves slot-by-slot from Layer 4 -> Layer 3 -> Common -> Season -> Psalter Base', () => {
  const psalterKey = makePsalterLayerKey(1, 2); // Tuần I · Thứ Ba
  const seasonKey = makeSeasonLayerKey('ADVENT');
  const commonKey = makeCommonLayerKey('THANH_MUC_TU');
  const vincentianKey = makeVincentianLayerKey('st-vincent-de-paul');

  let bundle: HourSlotOverridesBundle = {};
  // Layer 1 (Psalter Base): Hymn, Psalmody, Short Reading, Prayer
  bundle = setSlotOverrideSparse(bundle, psalterKey, 'MORNING_PRAYER', 'slot_hymn', {
    textByLang: { vi: 'Thánh thi nền Tuần I Thứ Ba' },
  });
  bundle = setSlotOverrideSparse(bundle, psalterKey, 'MORNING_PRAYER', 'slot_psalmody', {
    textByLang: { vi: '### Tv 62\nĐC 1: Lạy Thiên Chúa, Ngài là Chúa con thờ.' },
  });
  bundle = setSlotOverrideSparse(bundle, psalterKey, 'MORNING_PRAYER', 'slot_prayer', {
    textByLang: { vi: 'Lời nguyện nền Thứ Ba.' },
  });

  // Layer 2 (Season): Overrides Hymn only
  bundle = setSlotOverrideSparse(bundle, seasonKey, 'MORNING_PRAYER', 'slot_hymn', {
    textByLang: { vi: 'Thánh thi Mùa Vọng' },
  });

  // Common Buffer (Pastors): Overrides Intercessions & Short Reading
  bundle = setSlotOverrideSparse(bundle, commonKey, 'MORNING_PRAYER', 'slot_intercessions', {
    textByLang: { vi: 'Lời cầu Chung Các Thánh Mục Tử' },
  });
  bundle = setSlotOverrideSparse(bundle, commonKey, 'MORNING_PRAYER', 'slot_reading_1', {
    textByLang: { vi: 'Bài đọc Chung Các Thánh Mục Tử' },
    citation: '1 Pr 5,1-4',
  });

  // Layer 4 (Vincentian Proper): Overrides ONLY Concluding Prayer & Gospel Canticle
  bundle = setSlotOverrideSparse(bundle, vincentianKey, 'MORNING_PRAYER', 'slot_prayer', {
    textByLang: { vi: 'Lạy Chúa, Chúa đã ban cho thánh Vinh Sơn lòng bác ái.' },
  });
  bundle = setSlotOverrideSparse(bundle, vincentianKey, 'MORNING_PRAYER', 'slot_gospel_canticle', {
    textByLang: { vi: 'ĐC: Chúa đã sai tôi đi loan báo Tin Mừng cho người nghèo.' },
  });

  const layers: InheritanceLayerInput[] = [
    {
      kind: 'VINCENTIAN_FEAST',
      layerKey: vincentianKey,
      labelVi: 'Lễ Thánh Vinh Sơn Phaolô',
      cmsSlots: bundle[vincentianKey]?.MORNING_PRAYER,
    },
    {
      kind: 'COMMON_OF_SAINTS',
      layerKey: commonKey,
      labelVi: 'Chung Các Thánh Mục Tử',
      cmsSlots: bundle[commonKey]?.MORNING_PRAYER,
    },
    {
      kind: 'SEASONAL',
      layerKey: seasonKey,
      labelVi: 'Phần Riêng Mùa Vọng',
      cmsSlots: bundle[seasonKey]?.MORNING_PRAYER,
    },
    {
      kind: 'PSALTER_BASE',
      layerKey: psalterKey,
      labelVi: 'Ca vịnh Tuần I · Thứ Ba',
      cmsSlots: bundle[psalterKey]?.MORNING_PRAYER,
    },
  ];

  const resolved = resolveHourSlotsWithInheritance({
    hourType: 'MORNING_PRAYER',
    lang: 'vi',
    layersTopToBottom: layers,
  });

  // Layer 4 wins for Prayer & Gospel Canticle, and knows its fallback!
  assert.equal(resolved.slot_prayer.isOverriddenAtCurrentLayer, true);
  assert.equal(
    resolved.slot_prayer.effectiveValue?.textByLang?.vi,
    'Lạy Chúa, Chúa đã ban cho thánh Vinh Sơn lòng bác ái.'
  );
  assert.equal(resolved.slot_prayer.inheritedFallbackLabelVi, 'Ca vịnh Tuần I · Thứ Ba');
  assert.equal(resolved.slot_prayer.inheritedFallbackValue?.textByLang?.vi, 'Lời nguyện nền Thứ Ba.');

  assert.equal(resolved.slot_gospel_canticle.isOverriddenAtCurrentLayer, true);
  assert.equal(resolved.slot_gospel_canticle.sourceLayerKind, 'VINCENTIAN_FEAST');

  // Common buffer fills Intercessions & Reading 1 automatically
  assert.equal(resolved.slot_intercessions.isOverriddenAtCurrentLayer, false);
  assert.equal(resolved.slot_intercessions.sourceLayerKind, 'COMMON_OF_SAINTS');
  assert.equal(resolved.slot_intercessions.sourceLabelVi, 'Chung Các Thánh Mục Tử');
  assert.equal(resolved.slot_reading_1.effectiveValue?.citation, '1 Pr 5,1-4');

  // Seasonal layer fills Hymn automatically
  assert.equal(resolved.slot_hymn.isOverriddenAtCurrentLayer, false);
  assert.equal(resolved.slot_hymn.sourceLayerKind, 'SEASONAL');
  assert.equal(resolved.slot_hymn.effectiveValue?.textByLang?.vi, 'Thánh thi Mùa Vọng');

  // Psalter base fills Psalmody automatically
  assert.equal(resolved.slot_psalmody.isOverriddenAtCurrentLayer, false);
  assert.equal(resolved.slot_psalmody.sourceLayerKind, 'PSALTER_BASE');
  assert.equal(resolved.slot_psalmody.sourceLabelVi, 'Ca vịnh Tuần I · Thứ Ba');
});

test('sparse storage prunes empty slots, hours, and layers cleanly on clear', () => {
  const key = makeFeastLayerKey('st-francis-xavier');
  let bundle: HourSlotOverridesBundle = {};

  bundle = setSlotOverrideSparse(bundle, key, 'EVENING_PRAYER_2', 'slot_prayer', {
    textByLang: { vi: '   Lời nguyện riêng   ' },
  });
  assert.equal(bundle[key]?.EVENING_PRAYER_2?.slot_prayer?.textByLang?.vi, 'Lời nguyện riêng');

  // Clearing reverts and prunes empty hour & layer objects completely
  bundle = clearSlotOverrideSparse(bundle, key, 'EVENING_PRAYER_2', 'slot_prayer');
  assert.equal(bundle[key], undefined);
  assert.deepEqual(Object.keys(bundle), []);

  // Setting whitespace-only text also prunes cleanly
  bundle = setSlotOverrideSparse(bundle, key, 'EVENING_PRAYER_2', 'slot_prayer', {
    textByLang: { vi: '    \n  ' },
  });
  assert.deepEqual(bundle, {});
});

test('Office of Readings supports Reading II, Responsory II, and explicit Te Deum toggle (true / false / inherit)', () => {
  const slots = getApplicableSlotsForHour('OFFICE_OF_READINGS').map((s) => s.id);
  assert.ok(slots.includes('slot_reading_2'));
  assert.ok(slots.includes('slot_responsory_2'));
  assert.ok(slots.includes('slot_te_deum'));

  const morningSlots = getApplicableSlotsForHour('MORNING_PRAYER').map((s) => s.id);
  assert.equal(morningSlots.includes('slot_te_deum'), false);
  assert.equal(morningSlots.includes('slot_reading_2'), false);

  const key = makeVincentianLayerKey('st-louise-de-marillac');
  let bundle: HourSlotOverridesBundle = {};
  bundle = setSlotOverrideSparse(bundle, key, 'OFFICE_OF_READINGS', 'slot_te_deum', {
    teDeumEnabled: true,
  });

  const resolvedOn = resolveHourSlotsWithInheritance({
    hourType: 'OFFICE_OF_READINGS',
    lang: 'vi',
    defaultTeDeumEnabled: false,
    layersTopToBottom: [
      {
        kind: 'VINCENTIAN_FEAST',
        layerKey: key,
        labelVi: 'Lễ Thánh nữ Louise',
        cmsSlots: bundle[key]?.OFFICE_OF_READINGS,
      },
    ],
  });

  assert.equal(resolvedOn.slot_te_deum.isOverriddenAtCurrentLayer, true);
  assert.equal(resolvedOn.slot_te_deum.effectiveValue?.teDeumEnabled, true);
  assert.equal(resolvedOn.slot_te_deum.inheritedFallbackValue?.teDeumEnabled, false);

  // Assembling sections injects canonical Vietnamese Te Deum before closing prayer
  const baseSections: HourSectionItem[] = [
    {
      id: 'sec-hymn',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Thánh thi Kinh Sách' }] },
    },
    {
      id: 'sec-prayer',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện kết' }] },
    },
  ];
  const assembled = applyResolvedSlotsToHourSections({
    baseSections,
    resolvedSlots: resolvedOn,
    cmsActiveSlotIds: new Set(['slot_te_deum']),
    hourType: 'OFFICE_OF_READINGS',
    lang: 'vi',
  });
  assert.equal(assembled.sections.length, 3);
  assert.equal(assembled.sections[1].id, 'canonical-te-deum');
  assert.equal(assembled.sections[2].id, 'sec-prayer');
});

test('cloning slots copies all or selected slots from one celebration to another cleanly', () => {
  const srcKey = makeVincentianLayerKey('st-vincent-de-paul');
  const dstKey = makeVincentianLayerKey('bl-frederic-ozanam');

  let bundle: HourSlotOverridesBundle = {};
  bundle = setSlotOverrideSparse(bundle, srcKey, 'MORNING_PRAYER', 'slot_hymn', {
    textByLang: { vi: 'Thánh thi gia đình Vinh Sơn' },
  });
  bundle = setSlotOverrideSparse(bundle, srcKey, 'MORNING_PRAYER', 'slot_intercessions', {
    textByLang: { vi: 'Lời cầu kính thánh Vinh Sơn' },
  });
  bundle = setSlotOverrideSparse(bundle, srcKey, 'MORNING_PRAYER', 'slot_prayer', {
    textByLang: { vi: 'Lời nguyện thánh Vinh Sơn' },
  });

  // Selective clone: only hymn & intercessions
  const { nextBundle, copiedCount } = cloneHourSlotsBetweenLayers({
    bundle,
    sourceLayerKey: srcKey,
    targetLayerKey: dstKey,
    hourType: 'MORNING_PRAYER',
    slotIds: ['slot_hymn', 'slot_intercessions'],
  });

  assert.equal(copiedCount, 2);
  assert.equal(nextBundle[dstKey]?.MORNING_PRAYER?.slot_hymn?.textByLang?.vi, 'Thánh thi gia đình Vinh Sơn');
  assert.equal(
    nextBundle[dstKey]?.MORNING_PRAYER?.slot_intercessions?.textByLang?.vi,
    'Lời cầu kính thánh Vinh Sơn'
  );
  assert.equal(nextBundle[dstKey]?.MORNING_PRAYER?.slot_prayer, undefined);
});

test('extractSlotsFromHourSections & applyResolvedSlotsToHourSections preserve non-overridden KPV sections', () => {
  const kpvSections: HourSectionItem[] = [
    {
      id: 'kpv-invit',
      titleByLang: { vi: 'Giáo đầu' },
      blocksByLang: {
        vi: [
          { type: 'antiphon', label: 'ĐC', text: 'Hãy đến ta cùng thờ lạy Chúa.' },
          { type: 'verse', lines: ['Hãy đến đây ta reo hò mừng Chúa'] },
        ],
      },
    },
    {
      id: 'kpv-hymn',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [{ type: 'verse', lines: ['Ánh bình minh rạng rỡ'] }] },
    },
    {
      id: 'kpv-ps1',
      titleByLang: { vi: 'Tv 62 (63)' },
      blocksByLang: { vi: [{ type: 'antiphon', label: 'ĐC 1', text: 'Lạy Chúa con tìm kiếm Ngài' }] },
    },
    {
      id: 'kpv-prayer',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện thường nhật.' }] },
    },
  ];

  const extracted = extractSlotsFromHourSections(kpvSections, 'MORNING_PRAYER', 'vi');
  assert.ok(extracted.slot_invitatory?.textByLang?.vi?.includes('Hãy đến ta cùng thờ lạy Chúa.'));
  assert.ok(extracted.slot_hymn?.textByLang?.vi?.includes('Ánh bình minh rạng rỡ'));
  assert.ok(extracted.slot_psalmody?.textByLang?.vi?.includes('### Tv 62 (63)'));
  assert.equal(extracted.slot_prayer?.textByLang?.vi, 'Lời nguyện thường nhật.');

  // Override ONLY Invitatory Antiphon (with Psalm 99) and Closing Prayer
  const resolved = resolveHourSlotsWithInheritance({
    hourType: 'MORNING_PRAYER',
    lang: 'vi',
    layersTopToBottom: [
      {
        kind: 'VINCENTIAN_FEAST',
        layerKey: 'vincentian:st-vincent',
        labelVi: 'Lễ Thánh Vinh Sơn',
        cmsSlots: {
          slot_invitatory: {
            textByLang: { vi: 'ĐC: Hãy đến ta cùng suy tôn Chúa là Cha kẻ nghèo.' },
            invitatoryPsalmId: '99',
          },
          slot_prayer: {
            textByLang: { vi: 'Lạy Chúa, nhờ lời thánh Vinh Sơn chuyển cầu...' },
          },
        },
      },
      {
        kind: 'PSALTER_BASE',
        layerKey: 'psalter:w1-d2',
        labelVi: 'Ca vịnh Tuần I · Thứ Ba',
        builtInSlots: extracted,
      },
    ],
  });

  const merged = applyResolvedSlotsToHourSections({
    baseSections: kpvSections,
    resolvedSlots: resolved,
    cmsActiveSlotIds: new Set(['slot_invitatory', 'slot_prayer']),
    hourType: 'MORNING_PRAYER',
    lang: 'vi',
  });

  assert.equal(merged.preferredInvitatoryPsalmId, '99');
  // Hymn and Psalm 62 stay untouched verbatim
  assert.equal(merged.sections[1].id, 'kpv-hymn');
  assert.equal(merged.sections[2].id, 'kpv-ps1');
  // Invitatory antiphon updated while preserving psalm verses
  assert.equal(
    merged.sections[0].blocksByLang.vi[0].text,
    'Hãy đến ta cùng suy tôn Chúa là Cha kẻ nghèo.'
  );
  assert.equal(merged.sections[0].blocksByLang.vi[1].type, 'verse');
  // Closing prayer replaced with proper prayer
  assert.equal(
    merged.sections[3].blocksByLang.vi[0].text,
    'Lạy Chúa, nhờ lời thánh Vinh Sơn chuyển cầu...'
  );
});

test('sanitizers strip invalid slot IDs, invalid common codes, and empty entries cleanly', () => {
  const dirtySlots = {
    'vincentian:st-vincent': {
      MORNING_PRAYER: {
        slot_prayer: { textByLang: { vi: '  Lời nguyện hợp lệ  ' } },
        invalid_slot: { textByLang: { vi: 'Bỏ qua' } },
        slot_hymn: { textByLang: { vi: '   ' } },
      },
    },
    'empty:layer': {
      MORNING_PRAYER: {},
    },
  };
  const cleanSlots = sanitizeHourSlotOverrides(dirtySlots);
  assert.deepEqual(Object.keys(cleanSlots), ['vincentian:st-vincent']);
  assert.deepEqual(Object.keys(cleanSlots['vincentian:st-vincent']?.MORNING_PRAYER ?? {}), ['slot_prayer']);

  const cleanCommons = sanitizeCelebrationCommonRefs({
    'st-vincent-de-paul': 'THANH_MUC_TU',
    'bad-feast': 'NOT_A_COMMON',
  });
  assert.deepEqual(cleanCommons, { 'st-vincent-de-paul': 'THANH_MUC_TU' });

  // Inference helper selects sensible Commons for Vincentian saints
  assert.equal(
    inferDefaultCommonOfSaints({
      slug: 'st-john-gabriel-perboyre',
      translations: { vi: { title: 'Thánh Gioan Gabriel Perboyre, linh mục, tử đạo' } },
      linkedSaintIds: [],
    }),
    'THANH_TU_DAO'
  );
  assert.equal(
    inferDefaultCommonOfSaints({
      slug: 'our-lady-miraculous-medal',
      translations: { vi: { title: 'Đức Mẹ Ban Ơn (Ảnh Phép Lạ)' } },
      linkedSaintIds: [],
    }),
    'DUC_MARIA'
  );
  assert.equal(
    inferDefaultCommonOfSaints({
      slug: 'most-holy-trinity',
      translations: { vi: { title: 'Lễ Chúa Ba Ngôi' } },
      linkedSaintIds: [],
    }),
    undefined
  );
});
