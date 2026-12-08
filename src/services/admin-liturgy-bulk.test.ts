import test from 'node:test';
import assert from 'node:assert/strict';
import type { CelebrationRecord, HourSlotOverridesBundle } from '../types/liturgy';
import {
  makeCommonLayerKey,
  makeVincentianLayerKey,
  setSlotOverrideSparse,
} from './liturgical-slot-inheritance';
import {
  buildCelebrationHourStatusRows,
  bulkAssignCommonOfSaints,
  bulkClearSlotsForCelebrations,
  bulkCloneSlotsToCelebrations,
  bulkSetTeDeumForCelebrations,
} from './admin-liturgy-bulk';

function makeCel(slug: string, title: string, fixedMonth: number, fixedDay: number): CelebrationRecord {
  return {
    id: `cel-${slug}`,
    slug,
    calendarScope: 'VINCENTIAN_FAMILY',
    celebrationType: 'FIXED_DATE',
    fixedMonth,
    fixedDay,
    baseRankCode: 'MEMORIAL',
    liturgicalColor: 'WHITE',
    linkedSaintIds: [],
    translations: { vi: { title } },
  };
}

test('buildCelebrationHourStatusRows distinguishes CUSTOM, INHERITED_COMMON, and INHERITED slots accurately', () => {
  const stVincent = makeCel('st-vincent-de-paul', 'Thánh Vinh Sơn Phaolô, linh mục', 9, 27);
  const blOzanam = makeCel('bl-frederic-ozanam', 'Chân phước Frêđêricô Ozanam', 9, 9);

  let bundle: HourSlotOverridesBundle = {};
  bundle = setSlotOverrideSparse(
    bundle,
    makeVincentianLayerKey(stVincent.slug),
    'MORNING_PRAYER',
    'slot_prayer',
    { textByLang: { vi: 'Lời nguyện riêng thánh Vinh Sơn.' } }
  );
  bundle = setSlotOverrideSparse(
    bundle,
    makeCommonLayerKey('THANH_MUC_TU'),
    'MORNING_PRAYER',
    'slot_hymn',
    { textByLang: { vi: 'Thánh thi Chung Mục Tử.' } }
  );

  const rows = buildCelebrationHourStatusRows({
    celebrations: [stVincent, blOzanam],
    scope: 'VINCENTIAN_FEAST',
    hourType: 'MORNING_PRAYER',
    lang: 'vi',
    hourSlotOverrides: bundle,
    celebrationCommonRefs: { [stVincent.slug]: 'THANH_MUC_TU' },
    saints: [],
  });

  const vincentRow = rows[0];
  assert.equal(vincentRow.customCount, 1);
  assert.equal(vincentRow.cells.slot_prayer.status, 'CUSTOM');
  assert.equal(vincentRow.cells.slot_hymn.status, 'INHERITED_COMMON');
  assert.equal(vincentRow.cells.slot_psalmody.status, 'INHERITED');

  const ozanamRow = rows[1];
  assert.equal(ozanamRow.customCount, 0);
  assert.equal(ozanamRow.cells.slot_prayer.status, 'INHERITED');
});

test('bulkAssignCommonOfSaints assigns and resets Common of Saints for multiple selected celebrations', () => {
  const assigned = bulkAssignCommonOfSaints({
    existingRefs: { existing: 'DUC_MARIA' },
    slugs: ['st-clet', 'st-perboyre'],
    commonCode: 'THANH_TU_DAO',
  });
  assert.equal(assigned.affectedCount, 2);
  assert.equal(assigned.nextRefs['st-clet'], 'THANH_TU_DAO');
  assert.equal(assigned.nextRefs['st-perboyre'], 'THANH_TU_DAO');
  assert.equal(assigned.nextRefs['existing'], 'DUC_MARIA');

  const reset = bulkAssignCommonOfSaints({
    existingRefs: assigned.nextRefs,
    slugs: ['st-clet'],
    commonCode: 'AUTO',
  });
  assert.equal(reset.nextRefs['st-clet'], undefined);
  assert.equal(reset.nextRefs['st-perboyre'], 'THANH_TU_DAO');
});

test('bulkCloneSlotsToCelebrations, bulkSetTeDeumForCelebrations, and bulkClearSlotsForCelebrations work sparsely', () => {
  const srcKey = makeVincentianLayerKey('st-vincent-de-paul');
  let bundle: HourSlotOverridesBundle = {};
  bundle = setSlotOverrideSparse(bundle, srcKey, 'MORNING_PRAYER', 'slot_hymn', {
    textByLang: { vi: 'Thánh thi Vinh Sơn' },
  });
  bundle = setSlotOverrideSparse(bundle, srcKey, 'MORNING_PRAYER', 'slot_intercessions', {
    textByLang: { vi: 'Lời cầu Vinh Sơn' },
  });

  // Bulk clone to 2 feasts at once
  const cloned = bulkCloneSlotsToCelebrations({
    bundle,
    sourceLayerKey: srcKey,
    targetSlugs: ['bl-ozanam', 'st-cottolengo'],
    scope: 'VINCENTIAN_FEAST',
    hourType: 'MORNING_PRAYER',
    slotIds: ['slot_hymn', 'slot_intercessions'],
  });
  assert.equal(cloned.updatedCelebrationsCount, 2);
  assert.equal(cloned.totalCopiedSlots, 4);
  assert.equal(
    cloned.nextBundle[makeVincentianLayerKey('bl-ozanam')]?.MORNING_PRAYER?.slot_hymn?.textByLang?.vi,
    'Thánh thi Vinh Sơn'
  );

  // Bulk enable Te Deum on Office of Readings
  const teDeumOn = bulkSetTeDeumForCelebrations({
    bundle: cloned.nextBundle,
    targetSlugs: ['bl-ozanam', 'st-cottolengo'],
    scope: 'VINCENTIAN_FEAST',
    mode: 'ENABLE',
  });
  assert.equal(teDeumOn.affectedCount, 2);
  assert.equal(
    teDeumOn.nextBundle[makeVincentianLayerKey('bl-ozanam')]?.OFFICE_OF_READINGS?.slot_te_deum
      ?.teDeumEnabled,
    true
  );

  // Bulk clear Morning Prayer slots -> prunes empty Morning Prayer containers while keeping Office of Readings Te Deum intact
  const cleared = bulkClearSlotsForCelebrations({
    bundle: teDeumOn.nextBundle,
    targetSlugs: ['bl-ozanam', 'st-cottolengo'],
    scope: 'VINCENTIAN_FEAST',
    hourType: 'MORNING_PRAYER',
  });
  assert.equal(cleared.affectedCelebrationsCount, 2);
  assert.equal(cleared.clearedSlotsCount, 4);
  assert.equal(
    cleared.nextBundle[makeVincentianLayerKey('bl-ozanam')]?.MORNING_PRAYER,
    undefined
  );
  assert.equal(
    cleared.nextBundle[makeVincentianLayerKey('bl-ozanam')]?.OFFICE_OF_READINGS?.slot_te_deum
      ?.teDeumEnabled,
    true
  );
});
