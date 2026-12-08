import type {
  CelebrationRecord,
  CommonOfSaintsCode,
  HourSlotOverridesBundle,
  LiturgicalHourType,
  LiturgicalSlotId,
} from '../types/liturgy';
import type { SaintProfile } from '../types/heritage';
import {
  clearSlotOverrideSparse,
  cloneHourSlotsBetweenLayers,
  COMMON_OF_SAINTS_LABEL_MAP,
  getApplicableSlotsForHour,
  hasSlotOverrideData,
  inferDefaultCommonOfSaints,
  makeCommonLayerKey,
  makeFeastLayerKey,
  makeVincentianLayerKey,
  setSlotOverrideSparse,
} from './liturgical-slot-inheritance';

export type CelebrationLayerScope = 'VINCENTIAN_FEAST' | 'GENERAL_FEAST';

export type SlotMatrixStatus = 'CUSTOM' | 'INHERITED_COMMON' | 'INHERITED';

export interface SlotStatusCell {
  slotId: LiturgicalSlotId;
  status: SlotMatrixStatus;
  shortLabelVi: string;
  tooltipVi: string;
}

export interface CelebrationHourStatusRow {
  celebration: CelebrationRecord;
  layerKey: string;
  effectiveCommon?: CommonOfSaintsCode;
  customCount: number;
  totalSlots: number;
  cells: Record<LiturgicalSlotId, SlotStatusCell>;
}

export const SLOT_COMPACT_HEADER_VI: Record<LiturgicalSlotId, string> = {
  slot_invitatory: 'Giáo đầu',
  slot_hymn: 'Thánh thi',
  slot_psalmody: 'Thánh vịnh',
  slot_reading_1: 'Bài đọc I',
  slot_responsory_1: 'Xướng đáp I',
  slot_reading_2: 'Bài đọc II',
  slot_responsory_2: 'Xướng đáp II',
  slot_te_deum: 'Te Deum',
  slot_gospel_canticle: 'TC Tin Mừng',
  slot_intercessions: 'Lời cầu',
  slot_prayer: 'Lời nguyện',
};

export function getCompactSlotHeaderVi(
  slotId: LiturgicalSlotId,
  hourType: LiturgicalHourType
): string {
  if (slotId === 'slot_reading_1') {
    return hourType === 'OFFICE_OF_READINGS' ? 'Bài đọc I' : 'Bài đọc';
  }
  if (slotId === 'slot_responsory_1') {
    return hourType === 'OFFICE_OF_READINGS' ? 'Xướng đáp I' : 'Xướng đáp';
  }
  return SLOT_COMPACT_HEADER_VI[slotId];
}

export function makeCelebrationTargetLayerKey(
  slug: string,
  scope: CelebrationLayerScope
): string {
  return scope === 'VINCENTIAN_FEAST'
    ? makeVincentianLayerKey(slug)
    : makeFeastLayerKey(slug);
}

/**
 * Computes per-slot status ('CUSTOM' vs 'INHERITED_COMMON' vs 'INHERITED')
 * for a list of celebrations in the active Liturgical Hour.
 */
export function buildCelebrationHourStatusRows(params: {
  celebrations: CelebrationRecord[];
  scope: CelebrationLayerScope;
  hourType: LiturgicalHourType;
  lang: string;
  hourSlotOverrides: HourSlotOverridesBundle | undefined;
  celebrationCommonRefs: Record<string, CommonOfSaintsCode> | undefined;
  saints: SaintProfile[];
}): CelebrationHourStatusRow[] {
  const {
    celebrations,
    scope,
    hourType,
    lang,
    hourSlotOverrides,
    celebrationCommonRefs,
    saints,
  } = params;

  const bundle = hourSlotOverrides ?? {};
  const applicable = getApplicableSlotsForHour(hourType);

  return celebrations.map((celebration) => {
    const layerKey = makeCelebrationTargetLayerKey(celebration.slug, scope);
    const ownHourSlots = bundle[layerKey]?.[hourType];
    const effectiveCommon =
      celebrationCommonRefs?.[celebration.slug] ??
      inferDefaultCommonOfSaints(celebration, saints);
    const commonHourSlots = effectiveCommon
      ? bundle[makeCommonLayerKey(effectiveCommon)]?.[hourType]
      : undefined;

    const cells = {} as Record<LiturgicalSlotId, SlotStatusCell>;
    let customCount = 0;

    for (const def of applicable) {
      const slotId = def.id;
      const ownVal = ownHourSlots?.[slotId];
      const hasOwn =
        slotId === 'slot_te_deum'
          ? typeof ownVal?.teDeumEnabled === 'boolean'
          : hasSlotOverrideData(ownVal, lang);

      if (hasOwn) {
        customCount += 1;
        cells[slotId] = {
          slotId,
          status: 'CUSTOM',
          shortLabelVi:
            slotId === 'slot_te_deum'
              ? ownVal?.teDeumEnabled
                ? 'Bật riêng'
                : 'Tắt riêng'
              : 'Đã có dữ liệu',
          tooltipVi:
            slotId === 'slot_te_deum'
              ? ownVal?.teDeumEnabled
                ? 'Phần riêng: Đã bật Thánh thi Te Deum'
                : 'Phần riêng: Đã tắt Thánh thi Te Deum'
              : 'Đã có dữ liệu riêng cho ngày lễ này',
        };
        continue;
      }

      const commonVal = commonHourSlots?.[slotId];
      const hasCommonCms =
        slotId === 'slot_te_deum'
          ? typeof commonVal?.teDeumEnabled === 'boolean'
          : hasSlotOverrideData(commonVal, lang);

      if (hasCommonCms && effectiveCommon) {
        const commonName = COMMON_OF_SAINTS_LABEL_MAP[effectiveCommon];
        cells[slotId] = {
          slotId,
          status: 'INHERITED_COMMON',
          shortLabelVi: 'Kế thừa',
          tooltipVi: `Đang kế thừa từ ${commonName}`,
        };
      } else {
        const fallbackNote = effectiveCommon
          ? `Đang kế thừa (${COMMON_OF_SAINTS_LABEL_MAP[effectiveCommon]} / Ca vịnh nền)`
          : 'Đang kế thừa từ Mùa / Ca vịnh 4 tuần';
        cells[slotId] = {
          slotId,
          status: 'INHERITED',
          shortLabelVi: 'Kế thừa',
          tooltipVi: fallbackNote,
        };
      }
    }

    return {
      celebration,
      layerKey,
      effectiveCommon,
      customCount,
      totalSlots: applicable.length,
      cells,
    };
  });
}

/**
 * Bulk assigns (or resets to AUTO) the Common of Saints buffer for multiple selected celebrations.
 */
export function bulkAssignCommonOfSaints(params: {
  existingRefs: Record<string, CommonOfSaintsCode> | undefined;
  slugs: string[];
  commonCode: CommonOfSaintsCode | 'AUTO';
}): { nextRefs: Record<string, CommonOfSaintsCode>; affectedCount: number } {
  const { existingRefs, slugs, commonCode } = params;
  const nextRefs: Record<string, CommonOfSaintsCode> = { ...(existingRefs ?? {}) };
  const uniqueSlugs = Array.from(new Set(slugs.map((s) => s.trim()).filter(Boolean)));

  for (const slug of uniqueSlugs) {
    if (commonCode === 'AUTO') {
      delete nextRefs[slug];
    } else {
      nextRefs[slug] = commonCode;
    }
  }

  return { nextRefs, affectedCount: uniqueSlugs.length };
}

/**
 * Bulk clones selected slots from one source layer into multiple selected celebrations for the active hour.
 */
export function bulkCloneSlotsToCelebrations(params: {
  bundle: HourSlotOverridesBundle | undefined;
  sourceLayerKey: string;
  targetSlugs: string[];
  scope: CelebrationLayerScope;
  hourType: LiturgicalHourType;
  slotIds: LiturgicalSlotId[];
}): { nextBundle: HourSlotOverridesBundle; updatedCelebrationsCount: number; totalCopiedSlots: number } {
  const { bundle, sourceLayerKey, targetSlugs, scope, hourType, slotIds } = params;
  let nextBundle = bundle ? { ...bundle } : {};
  let updatedCelebrationsCount = 0;
  let totalCopiedSlots = 0;

  const uniqueSlugs = Array.from(new Set(targetSlugs.map((s) => s.trim()).filter(Boolean)));
  for (const slug of uniqueSlugs) {
    const targetLayerKey = makeCelebrationTargetLayerKey(slug, scope);
    if (targetLayerKey === sourceLayerKey) continue;
    const res = cloneHourSlotsBetweenLayers({
      bundle: nextBundle,
      sourceLayerKey,
      targetLayerKey,
      hourType,
      slotIds,
    });
    nextBundle = res.nextBundle;
    if (res.copiedCount > 0) {
      updatedCelebrationsCount += 1;
      totalCopiedSlots += res.copiedCount;
    }
  }

  return { nextBundle, updatedCelebrationsCount, totalCopiedSlots };
}

/**
 * Bulk clears all or specific slot overrides across multiple selected celebrations for an hour,
 * automatically pruning empty sparse keys so they revert cleanly to inheritance.
 */
export function bulkClearSlotsForCelebrations(params: {
  bundle: HourSlotOverridesBundle | undefined;
  targetSlugs: string[];
  scope: CelebrationLayerScope;
  hourType: LiturgicalHourType;
  slotIds?: LiturgicalSlotId[];
}): { nextBundle: HourSlotOverridesBundle; clearedSlotsCount: number; affectedCelebrationsCount: number } {
  const { bundle, targetSlugs, scope, hourType, slotIds } = params;
  let nextBundle = bundle ? { ...bundle } : {};
  let clearedSlotsCount = 0;
  let affectedCelebrationsCount = 0;

  const uniqueSlugs = Array.from(new Set(targetSlugs.map((s) => s.trim()).filter(Boolean)));
  const applicableIds =
    slotIds && slotIds.length > 0
      ? slotIds
      : getApplicableSlotsForHour(hourType).map((d) => d.id);

  for (const slug of uniqueSlugs) {
    const layerKey = makeCelebrationTargetLayerKey(slug, scope);
    const existingHour = nextBundle[layerKey]?.[hourType];
    if (!existingHour) continue;

    let clearedHere = 0;
    for (const slotId of applicableIds) {
      if (existingHour[slotId]) {
        nextBundle = clearSlotOverrideSparse(nextBundle, layerKey, hourType, slotId);
        clearedHere += 1;
      }
    }
    if (clearedHere > 0) {
      clearedSlotsCount += clearedHere;
      affectedCelebrationsCount += 1;
    }
  }

  return { nextBundle, clearedSlotsCount, affectedCelebrationsCount };
}

/**
 * Bulk sets or clears Te Deum (Office of Readings) for multiple selected celebrations.
 */
export function bulkSetTeDeumForCelebrations(params: {
  bundle: HourSlotOverridesBundle | undefined;
  targetSlugs: string[];
  scope: CelebrationLayerScope;
  mode: 'ENABLE' | 'DISABLE' | 'INHERIT';
}): { nextBundle: HourSlotOverridesBundle; affectedCount: number } {
  const { bundle, targetSlugs, scope, mode } = params;
  let nextBundle = bundle ? { ...bundle } : {};
  const uniqueSlugs = Array.from(new Set(targetSlugs.map((s) => s.trim()).filter(Boolean)));

  for (const slug of uniqueSlugs) {
    const layerKey = makeCelebrationTargetLayerKey(slug, scope);
    if (mode === 'INHERIT') {
      nextBundle = clearSlotOverrideSparse(
        nextBundle,
        layerKey,
        'OFFICE_OF_READINGS',
        'slot_te_deum'
      );
    } else {
      nextBundle = setSlotOverrideSparse(
        nextBundle,
        layerKey,
        'OFFICE_OF_READINGS',
        'slot_te_deum',
        { teDeumEnabled: mode === 'ENABLE' }
      );
    }
  }

  return { nextBundle, affectedCount: uniqueSlugs.length };
}
