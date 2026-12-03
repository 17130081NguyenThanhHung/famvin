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

/**
 * Merges incoming Cloud/IndexedDB uiTranslations with defaults while upgrading
 * legacy "Gia Đình Vinh Sơn" / "Vincentian Family" brand titles to the new
 * multilingual "Phụng Vụ Vinh Sơn" / "Vincentian Liturgy" names.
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
    merged[code] = nextDict;
  }

  return merged;
}
