export const MIN_PRAYER_FONT_SIZE_PX = 10;
export const MAX_PRAYER_FONT_SIZE_PX = 28;
export const PRAYER_FONT_SIZE_STEP_PX = 0.5;
export const DEFAULT_PRAYER_FONT_SIZE_PX = 18;

export const MIN_PRAYER_LINE_HEIGHT = 1.4;
export const MAX_PRAYER_LINE_HEIGHT = 2.2;
export const DEFAULT_PRAYER_LINE_HEIGHT = 1.78;
export const DEFAULT_PRAYER_FONT_SLUG = 'eb-garamond';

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

export function getDefaultTypographyPatch() {
  return {
    fontSlug: DEFAULT_PRAYER_FONT_SLUG,
    fontSizePx: DEFAULT_PRAYER_FONT_SIZE_PX,
    lineHeight: DEFAULT_PRAYER_LINE_HEIGHT,
    showRubrics: true,
  };
}
