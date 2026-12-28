import {
  DATA_SCHEMA_VERSION,
  needsDataSchemaUpgrade,
} from './data-schema-version';

export const MIN_PRAYER_FONT_SIZE_PX = 10;
export const MAX_PRAYER_FONT_SIZE_PX = 28;
export const PRAYER_FONT_SIZE_STEP_PX = 0.5;
export const DEFAULT_PRAYER_FONT_SIZE_PX = 18;
export const DEFAULT_MOBILE_PRAYER_FONT_SIZE_PX = 17;

export const MIN_PRAYER_LINE_HEIGHT = 1.4;
export const MAX_PRAYER_LINE_HEIGHT = 2.2;
export const DEFAULT_PRAYER_LINE_HEIGHT = 1.75;
export const DEFAULT_PRAYER_FONT_SLUG = 'lora';
export const DEFAULT_PRAYER_FONT_FAMILY = '"Lora", Georgia, serif';

export const DEFAULT_LIGHT_TEXT_PRIMARY = '#1f1d1a';
export const DEFAULT_LIGHT_RUBRIC_COLOR = '#8b1e24';

export const PRAYER_FONT_SCALE_RATIOS = {
  title: 1.35,
  subheading: 1.12,
  body: 1,
  rubric: 0.88,
  note: 0.82,
  tag: 0.78,
} as const;

export function clampPrayerFontSizePx(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PRAYER_FONT_SIZE_PX;
  const clamped = Math.min(MAX_PRAYER_FONT_SIZE_PX, Math.max(MIN_PRAYER_FONT_SIZE_PX, value));
  return Math.round(clamped * 2) / 2;
}

export function clampPrayerLineHeight(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PRAYER_LINE_HEIGHT;
  const clamped = Math.min(MAX_PRAYER_LINE_HEIGHT, Math.max(MIN_PRAYER_LINE_HEIGHT, value));
  return Math.round(clamped * 100) / 100;
}

export function formatPrayerFontSizePx(value: number): string {
  const normalized = clampPrayerFontSizePx(value);
  return Number.isInteger(normalized) ? `${normalized}px` : `${normalized.toFixed(1)}px`;
}

export interface ProportionalPrayerSizes {
  titlePx: number;
  subheadingPx: number;
  bodyPx: number;
  rubricPx: number;
  notePx: number;
  tagPx: number;
}

export function computeProportionalPrayerSizes(baseFontSizePx: number): ProportionalPrayerSizes {
  const bodyPx = clampPrayerFontSizePx(baseFontSizePx);
  return {
    titlePx: Number((bodyPx * PRAYER_FONT_SCALE_RATIOS.title).toFixed(2)),
    subheadingPx: Number((bodyPx * PRAYER_FONT_SCALE_RATIOS.subheading).toFixed(2)),
    bodyPx,
    rubricPx: Number((bodyPx * PRAYER_FONT_SCALE_RATIOS.rubric).toFixed(2)),
    notePx: Number((bodyPx * PRAYER_FONT_SCALE_RATIOS.note).toFixed(2)),
    tagPx: Number((bodyPx * PRAYER_FONT_SCALE_RATIOS.tag).toFixed(2)),
  };
}

export const FONT_MIGRATION_SCHEMA_VERSION = '2026.12.27.3';

/**
 * One-time gentle font migration during the 2026.12.27.3 schema upgrade:
 * Returning users who previously had the old default `eb-garamond` stored under
 * a `branchSchemaVersion` older than `FONT_MIGRATION_SCHEMA_VERSION` are upgraded once to `lora`.
 * Users who explicitly pick `eb-garamond` at or after `2026.12.27.3` keep their choice
 * across all subsequent schema upgrades (including 2026.12.27.4+).
 */
export function resolveMigratedFontSlug(input: {
  savedFontSlug?: string | null;
  savedSchemaVersion?: string | null;
  targetSchemaVersion?: string;
}): { fontSlug: string; migratedToLora: boolean } {
  const rawSlug = typeof input.savedFontSlug === 'string' ? input.savedFontSlug.trim() : '';
  if (!rawSlug) {
    return { fontSlug: DEFAULT_PRAYER_FONT_SLUG, migratedToLora: false };
  }
  const targetSchema = input.targetSchemaVersion ?? FONT_MIGRATION_SCHEMA_VERSION;
  if (rawSlug === 'eb-garamond' && needsDataSchemaUpgrade(input.savedSchemaVersion, targetSchema)) {
    return { fontSlug: DEFAULT_PRAYER_FONT_SLUG, migratedToLora: true };
  }
  return { fontSlug: rawSlug, migratedToLora: false };
}

export function getDefaultTypographyPatch() {
  return {
    fontSlug: DEFAULT_PRAYER_FONT_SLUG,
    fontSizePx: DEFAULT_PRAYER_FONT_SIZE_PX,
    lineHeight: DEFAULT_PRAYER_LINE_HEIGHT,
    showRubrics: true,
  };
}
