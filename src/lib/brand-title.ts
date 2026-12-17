export const BRAND_TITLE_BY_LANG: Record<string, string> = {
  vi: 'Phụng Vụ Vinh Sơn',
  en: 'Vincentian Liturgy',
  fr: 'Liturgie Vincentienne',
  es: 'Liturgia Vicenciana',
  it: 'Liturgia Vincenziana',
  la: 'Liturgia Vincentiana',
};

const LEGACY_BRAND_TITLES = new Set([
  'gia đình vinh sơn',
  'gia đình vinh sơn — phụng vụ & di sản',
  'gia đình vinh sơn - phụng vụ vinh sơn',
  'vincentian family',
  'famille vincentienne',
  'familia vicenciana',
  'famiglia vincenziana',
]);

export function getLocalizedBrandTitle(lang: string): string {
  const normalized = (lang || 'vi').toLowerCase().trim();
  if (BRAND_TITLE_BY_LANG[normalized]) return BRAND_TITLE_BY_LANG[normalized];
  const base = normalized.split(/[-_]/)[0];
  return BRAND_TITLE_BY_LANG[base] ?? BRAND_TITLE_BY_LANG.en;
}

export function isLegacyBrandTitle(value: string | undefined | null): boolean {
  if (!value) return true;
  return LEGACY_BRAND_TITLES.has(value.trim().toLowerCase());
}

const LEGACY_FOOTER_SUBTITLES = new Set([
  'vinh son communications department',
  'congregatio missionis · familia vincentiana',
]);

function isLegacyFooterSubtitle(value: string): boolean {
  const lower = value.trim().toLowerCase();
  if (LEGACY_FOOTER_SUBTITLES.has(lower)) return true;
  if (lower.includes('vinh son communications')) return true;
  if (lower.includes('vinh sơn') && lower.includes('communications')) return true;
  return false;
}

const DEFAULT_FOOTER_SUBTITLE_BY_LANG: Record<string, string> = {
  vi: 'Ban Truyền Thông Gia Đình Vinh Sơn',
  en: 'Vincentian Communications',
  fr: 'Communications Vincentiennes',
  es: 'Comunicaciones Vicencianas',
  it: 'Comunicazioni Vincenziane',
};

/**
 * Merges incoming Cloud/IndexedDB uiTranslations with defaults while upgrading
 * legacy "Gia Đình Vinh Sơn" / "Vincentian Family" brand titles, legacy footer subtitles,
 * outdated Prayer Treasury headings, and guarding First Vespers labels.
 */
export function mergeUiTranslationsWithBrandMigration(
  defaults: Record<string, Record<string, string>>,
  incoming?: Record<string, Record<string, string>>
): Record<string, Record<string, string>> {
  if (!incoming || typeof incoming !== 'object') return defaults;

  const langCodes = new Set([...Object.keys(defaults), ...Object.keys(incoming)]);
  const merged: Record<string, Record<string, string>> = {};

  for (const code of langCodes) {
    const defDict = defaults[code] ?? {};
    const incDict = incoming[code] ?? {};
    const nextDict: Record<string, string> = {
      ...defDict,
      ...incDict,
    };
    if (isLegacyBrandTitle(nextDict.brandTitle)) {
      nextDict.brandTitle = defDict.brandTitle ?? getLocalizedBrandTitle(code);
    }
    if (
      typeof nextDict.footerSubtitle === 'string' &&
      isLegacyFooterSubtitle(nextDict.footerSubtitle)
    ) {
      nextDict.footerSubtitle =
        defDict.footerSubtitle ??
        DEFAULT_FOOTER_SUBTITLE_BY_LANG[code] ??
        DEFAULT_FOOTER_SUBTITLE_BY_LANG.en;
    }
    if (
      typeof nextDict['hour.EVENING_PRAYER_1'] === 'string' &&
      /^(kinh\s*chiều|evening\s*prayer)$/i.test(nextDict['hour.EVENING_PRAYER_1'].trim())
    ) {
      delete nextDict['hour.EVENING_PRAYER_1'];
    }
    if (
      typeof nextDict.prayersHeading === 'string' &&
      /cửu\s*nhật|miraculous\s*medal\s*novena|neuvaine|novena/i.test(nextDict.prayersHeading)
    ) {
      delete nextDict.prayersHeading;
    }
    if (
      typeof nextDict.prayersSubtitle === 'string' &&
      /cửu\s*nhật|miraculous\s*medal\s*novena|neuvaine|novena/i.test(nextDict.prayersSubtitle)
    ) {
      delete nextDict.prayersSubtitle;
    }
    merged[code] = nextDict;
  }

  return merged;
}
