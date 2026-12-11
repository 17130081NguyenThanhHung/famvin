import { PRAYER_CATEGORY_NAMES, pickLocalized } from '../lib/i18n';
import { toSlug } from '../lib/slug';
import type {
  BuiltInPrayerCategory,
  PrayerCategoryRecord,
  VincentianPrayerItem,
} from '../types/heritage';

/**
 * Sentinel filter ID representing prayers whose categoryId is null (or points to a deleted category).
 */
export const UNCATEGORIZED_PRAYER_CATEGORY_ID = '__UNCATEGORIZED__' as const;

export type PrayerCategoryFilterValue = 'ALL' | typeof UNCATEGORIZED_PRAYER_CATEGORY_ID | string;

export const UNCATEGORIZED_SLUGS_BY_LANG: Record<string, string> = {
  vi: 'cac-kinh-nguyen-khac',
  en: 'other-prayers',
  fr: 'autres-prieres',
  es: 'otras-oraciones',
  it: 'altre-preghiere',
  la: 'aliae-preces',
};

export const UNCATEGORIZED_READER_LABELS: Record<string, string> = {
  vi: 'Các kinh nguyện khác',
  en: 'Other Prayers',
  fr: 'Autres Prières',
  es: 'Otras Oraciones',
  it: 'Altre Preghiere',
  la: 'Aliae Preces',
};

export const UNCATEGORIZED_ADMIN_LABELS: Record<string, string> = {
  vi: 'Chưa phân loại',
  en: 'Uncategorized',
  fr: 'Non classé',
  es: 'Sin categoría',
  it: 'Senza categoria',
  la: 'Sine categoria',
};

export const DEFAULT_PRAYER_CATEGORIES: PrayerCategoryRecord[] = [
  {
    id: 'DAILY_PRAYER',
    slug: 'kinh-hang-ngay',
    slugsByLang: {
      vi: 'kinh-hang-ngay',
      en: 'daily-prayers',
      fr: 'prieres-quotidiennes',
      es: 'oraciones-diarias',
      it: 'preghiere-quotidiane',
      la: 'preces-cotidianae',
    },
    sortOrder: 1,
    translations: {
      vi: { name: PRAYER_CATEGORY_NAMES.DAILY_PRAYER.vi },
      en: { name: PRAYER_CATEGORY_NAMES.DAILY_PRAYER.en },
      fr: { name: PRAYER_CATEGORY_NAMES.DAILY_PRAYER.fr },
      es: { name: PRAYER_CATEGORY_NAMES.DAILY_PRAYER.es },
      it: { name: PRAYER_CATEGORY_NAMES.DAILY_PRAYER.it },
      la: { name: 'Preces Cotidianae' },
    },
  },
  {
    id: 'MIRACULOUS_MEDAL_NOVENA',
    slug: 'tuan-cuu-nhat',
    slugsByLang: {
      vi: 'tuan-cuu-nhat',
      en: 'miraculous-medal-novena',
      fr: 'neuvaine',
      es: 'novena',
      it: 'novena',
      la: 'novena',
    },
    sortOrder: 2,
    translations: {
      vi: { name: PRAYER_CATEGORY_NAMES.MIRACULOUS_MEDAL_NOVENA.vi },
      en: { name: PRAYER_CATEGORY_NAMES.MIRACULOUS_MEDAL_NOVENA.en },
      fr: { name: PRAYER_CATEGORY_NAMES.MIRACULOUS_MEDAL_NOVENA.fr },
      es: { name: PRAYER_CATEGORY_NAMES.MIRACULOUS_MEDAL_NOVENA.es },
      it: { name: PRAYER_CATEGORY_NAMES.MIRACULOUS_MEDAL_NOVENA.it },
      la: { name: 'Novena Numismatis Miraculosi' },
    },
  },
  {
    id: 'LITANY',
    slug: 'kinh-cau',
    slugsByLang: {
      vi: 'kinh-cau',
      en: 'litanies',
      fr: 'litanies',
      es: 'letanias',
      it: 'litanie',
      la: 'litaniae',
    },
    sortOrder: 3,
    translations: {
      vi: { name: PRAYER_CATEGORY_NAMES.LITANY.vi },
      en: { name: PRAYER_CATEGORY_NAMES.LITANY.en },
      fr: { name: PRAYER_CATEGORY_NAMES.LITANY.fr },
      es: { name: PRAYER_CATEGORY_NAMES.LITANY.es },
      it: { name: PRAYER_CATEGORY_NAMES.LITANY.it },
      la: { name: 'Litaniae Vincentianae' },
    },
  },
  {
    id: 'COMMUNITY_RITE',
    slug: 'nghi-thuc-cong-doan',
    slugsByLang: {
      vi: 'nghi-thuc-cong-doan',
      en: 'community-rites',
      fr: 'rites-communautaires',
      es: 'ritos-comunitarios',
      it: 'riti-comunitari',
      la: 'ritus-communitatis',
    },
    sortOrder: 4,
    translations: {
      vi: { name: PRAYER_CATEGORY_NAMES.COMMUNITY_RITE.vi },
      en: { name: PRAYER_CATEGORY_NAMES.COMMUNITY_RITE.en },
      fr: { name: PRAYER_CATEGORY_NAMES.COMMUNITY_RITE.fr },
      es: { name: PRAYER_CATEGORY_NAMES.COMMUNITY_RITE.es },
      it: { name: PRAYER_CATEGORY_NAMES.COMMUNITY_RITE.it },
      la: { name: 'Ritus Communitatis' },
    },
  },
];

export function makePrayerCategoryDeletionId(categoryId: string): string {
  return `prayer_category:${categoryId.trim()}`;
}

export function sortPrayerCategories(
  categories: readonly PrayerCategoryRecord[] | undefined | null
): PrayerCategoryRecord[] {
  if (!Array.isArray(categories) || categories.length === 0) return [];
  return [...categories].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
    if (orderDiff !== 0) return orderDiff;
    const nameA = a.translations.vi?.name ?? a.translations.en?.name ?? a.slug;
    const nameB = b.translations.vi?.name ?? b.translations.en?.name ?? b.slug;
    return nameA.localeCompare(nameB, 'vi');
  });
}

export function sanitizePrayerCategories(
  raw: unknown,
  fallback: readonly PrayerCategoryRecord[] = DEFAULT_PRAYER_CATEGORIES
): PrayerCategoryRecord[] {
  if (!Array.isArray(raw)) {
    return sortPrayerCategories(fallback);
  }
  const seen = new Set<string>();
  const out: PrayerCategoryRecord[] = [];
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const rec = entry as Partial<PrayerCategoryRecord>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!id || seen.has(id)) return;
    seen.add(id);

    const translations: PrayerCategoryRecord['translations'] = {};
    if (rec.translations && typeof rec.translations === 'object') {
      for (const [langCode, val] of Object.entries(rec.translations)) {
        if (val && typeof val === 'object' && typeof val.name === 'string' && val.name.trim()) {
          translations[langCode] = {
            name: val.name.trim(),
            ...(typeof val.description === 'string' && val.description.trim()
              ? { description: val.description.trim() }
              : {}),
          };
        }
      }
    }
    const fallbackName =
      translations.vi?.name ??
      translations.en?.name ??
      (PRAYER_CATEGORY_NAMES[id as BuiltInPrayerCategory]?.vi ?? id);
    if (!translations.vi) {
      translations.vi = { name: fallbackName };
    }

    const baseSlug =
      typeof rec.slug === 'string' && rec.slug.trim()
        ? toSlug(rec.slug)
        : toSlug(translations.vi.name) || toSlug(id) || `danh-muc-${idx + 1}`;

    const slugsByLang: Record<string, string> = {};
    if (rec.slugsByLang && typeof rec.slugsByLang === 'object') {
      for (const [lc, sl] of Object.entries(rec.slugsByLang)) {
        if (typeof sl === 'string' && sl.trim()) {
          slugsByLang[lc] = toSlug(sl);
        }
      }
    }
    if (!slugsByLang.vi) {
      slugsByLang.vi = baseSlug;
    }

    const sortOrder =
      typeof rec.sortOrder === 'number' && Number.isFinite(rec.sortOrder)
        ? Math.max(1, Math.floor(rec.sortOrder))
        : idx + 1;

    out.push({
      id,
      slug: baseSlug,
      slugsByLang,
      sortOrder,
      translations,
    });
  });

  return sortPrayerCategories(out);
}

/**
 * Generates an accent-free URL-safe slug for a category name, guaranteeing uniqueness
 * against existing categories (excluding `excludeId` when editing).
 */
export function buildUniquePrayerCategorySlug(
  rawNameOrSlug: string,
  existingCategories: readonly PrayerCategoryRecord[],
  excludeId?: string | null
): string {
  const base = toSlug(rawNameOrSlug) || 'danh-muc-kinh';
  const taken = new Set<string>(Object.values(UNCATEGORIZED_SLUGS_BY_LANG));
  for (const cat of existingCategories) {
    if (excludeId && cat.id === excludeId) continue;
    if (cat.slug) taken.add(toSlug(cat.slug));
    if (cat.slugsByLang) {
      for (const sl of Object.values(cat.slugsByLang)) {
        if (sl) taken.add(toSlug(sl));
      }
    }
  }
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function getPrayerCategoryRouteSlug(
  category: PrayerCategoryRecord,
  lang?: string | null
): string {
  const normLang = (lang ?? 'vi').trim().toLowerCase() || 'vi';
  const localized = category.slugsByLang?.[normLang];
  if (localized && localized.trim()) return toSlug(localized);
  const translatedName = category.translations[normLang]?.name;
  if (normLang !== 'vi' && translatedName && translatedName.trim()) {
    return toSlug(translatedName);
  }
  return toSlug(category.slug) || toSlug(category.id);
}

export function findPrayerCategoryBySlug(
  categories: readonly PrayerCategoryRecord[] | undefined | null,
  rawSlug: string | null | undefined
): PrayerCategoryRecord | undefined {
  if (!rawSlug) return undefined;
  const target = toSlug(rawSlug);
  if (!target) return undefined;
  const list = categories && categories.length > 0 ? categories : DEFAULT_PRAYER_CATEGORIES;
  return list.find((cat) => {
    if (toSlug(cat.slug) === target || toSlug(cat.id) === target) return true;
    if (cat.slugsByLang) {
      for (const sl of Object.values(cat.slugsByLang)) {
        if (toSlug(sl) === target) return true;
      }
    }
    for (const tr of Object.values(cat.translations)) {
      if (tr?.name && toSlug(tr.name) === target) return true;
    }
    return false;
  });
}

export function isUncategorizedCategorySlug(rawSlug: string | null | undefined): boolean {
  if (!rawSlug) return false;
  const norm = toSlug(rawSlug);
  if (!norm) return false;
  return (
    norm === 'chua-phan-loai' ||
    norm === 'uncategorized' ||
    Object.values(UNCATEGORIZED_SLUGS_BY_LANG).includes(norm)
  );
}

export function getUncategorizedRouteSlug(lang?: string | null): string {
  const normLang = (lang ?? 'vi').trim().toLowerCase() || 'vi';
  return UNCATEGORIZED_SLUGS_BY_LANG[normLang] ?? UNCATEGORIZED_SLUGS_BY_LANG.en;
}

/**
 * Resolves the effective categoryId of a prayer:
 * - Respects explicit `categoryId: null` (uncategorized).
 * - Falls back to legacy `category` when `categoryId` is undefined.
 * - If `activeCategories` is provided, any categoryId not found in active categories resolves to `null` (safe uncategorized).
 */
export function resolvePrayerCategoryId(
  prayer: Pick<VincentianPrayerItem, 'category' | 'categoryId'>,
  activeCategories?: readonly PrayerCategoryRecord[]
): string | null {
  const raw =
    prayer.categoryId !== undefined
      ? prayer.categoryId
      : prayer.category !== undefined
        ? prayer.category
        : null;
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || trimmed === UNCATEGORIZED_PRAYER_CATEGORY_ID) return null;
  if (activeCategories) {
    const exists = activeCategories.some((c) => c.id === trimmed);
    if (!exists) return null;
  }
  return trimmed;
}

export function isPrayerUncategorized(
  prayer: Pick<VincentianPrayerItem, 'category' | 'categoryId'>,
  activeCategories?: readonly PrayerCategoryRecord[]
): boolean {
  return resolvePrayerCategoryId(prayer, activeCategories) === null;
}

export function countPrayersInCategory(
  prayers: readonly VincentianPrayerItem[],
  categoryId: string,
  activeCategories?: readonly PrayerCategoryRecord[]
): number {
  if (categoryId === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
    return prayers.filter((p) => isPrayerUncategorized(p, activeCategories)).length;
  }
  return prayers.filter((p) => resolvePrayerCategoryId(p, activeCategories) === categoryId).length;
}

export function getDynamicPrayerCategoryLabel(
  categoryId: string | null | undefined,
  categories: readonly PrayerCategoryRecord[] | undefined | null,
  lang: string,
  surface: 'ADMIN' | 'READER' = 'READER'
): string {
  const normLang = (lang || 'vi').trim().toLowerCase();
  const fallbackUncat =
    surface === 'ADMIN'
      ? UNCATEGORIZED_ADMIN_LABELS[normLang] ?? UNCATEGORIZED_ADMIN_LABELS.en
      : UNCATEGORIZED_READER_LABELS[normLang] ?? UNCATEGORIZED_READER_LABELS.en;

  if (!categoryId || categoryId === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
    return fallbackUncat;
  }

  const list = categories ?? DEFAULT_PRAYER_CATEGORIES;
  const matched = list.find((c) => c.id === categoryId);
  if (matched) {
    const loc = pickLocalized(matched.translations, normLang);
    if (loc?.name?.trim()) return loc.name.trim();
    return matched.slug;
  }

  // Fallback for legacy callers without activeCategories list
  const legacyMap = PRAYER_CATEGORY_NAMES[categoryId as BuiltInPrayerCategory];
  if (!categories && legacyMap) {
    return pickLocalized(legacyMap, normLang) ?? categoryId;
  }

  return fallbackUncat;
}

export interface UpsertPrayerCategoryInput {
  id?: string | null;
  slug?: string;
  sortOrder?: number;
  nameByLang: Record<string, string>;
  slugsByLang?: Record<string, string>;
}

/**
 * Pure state transition to create or update a PrayerCategoryRecord.
 * Preserves stable `id` on edits so every linked prayer automatically displays the updated name.
 */
export function upsertPrayerCategoryInList(
  existing: readonly PrayerCategoryRecord[],
  input: UpsertPrayerCategoryInput
): { nextCategories: PrayerCategoryRecord[]; record: PrayerCategoryRecord; isNew: boolean } {
  const cleanViName = input.nameByLang.vi?.trim() ?? '';
  const firstNonEmptyName =
    cleanViName ||
    Object.values(input.nameByLang).find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() ||
    'Danh mục mới';

  const existingMatch = input.id ? existing.find((c) => c.id === input.id) : undefined;
  const isNew = !existingMatch;
  const stableId = existingMatch?.id ?? `prayer_cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const translations: PrayerCategoryRecord['translations'] = {};
  for (const [lc, rawName] of Object.entries(input.nameByLang)) {
    const trimmed = rawName?.trim();
    if (trimmed) {
      translations[lc] = {
        ...(existingMatch?.translations[lc] ?? {}),
        name: trimmed,
      };
    }
  }
  if (!translations.vi) {
    translations.vi = { name: firstNonEmptyName };
  }

  const primarySlug = buildUniquePrayerCategorySlug(
    input.slug?.trim() || translations.vi.name,
    existing,
    stableId
  );

  const slugsByLang: Record<string, string> = {
    ...(existingMatch?.slugsByLang ?? {}),
    vi: primarySlug,
  };
  for (const [lc, tr] of Object.entries(translations)) {
    if (lc === 'vi') continue;
    const explicitLangSlug = input.slugsByLang?.[lc]?.trim();
    if (explicitLangSlug) {
      slugsByLang[lc] = toSlug(explicitLangSlug);
    } else if (tr.name) {
      slugsByLang[lc] = toSlug(tr.name);
    }
  }

  const maxSortOrder = existing.reduce((max, c) => Math.max(max, c.sortOrder || 0), 0);
  const sortOrder =
    typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder) && input.sortOrder >= 1
      ? Math.floor(input.sortOrder)
      : existingMatch?.sortOrder ?? maxSortOrder + 1;

  const record: PrayerCategoryRecord = {
    id: stableId,
    slug: primarySlug,
    slugsByLang,
    sortOrder,
    translations,
  };

  const nextList = isNew
    ? [...existing, record]
    : existing.map((c) => (c.id === stableId ? record : c));

  return {
    nextCategories: sortPrayerCategories(nextList),
    record,
    isNew,
  };
}

/**
 * Pure state transition to move a category up or down by 1 position, normalizing sequential sortOrder (1..N).
 */
export function reorderPrayerCategoryInList(
  existing: readonly PrayerCategoryRecord[],
  categoryId: string,
  direction: 'UP' | 'DOWN'
): PrayerCategoryRecord[] {
  const sorted = sortPrayerCategories(existing);
  const idx = sorted.findIndex((c) => c.id === categoryId);
  if (idx === -1) return sorted;
  const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sorted.length) return sorted;

  const swapped = [...sorted];
  const [moved] = swapped.splice(idx, 1);
  swapped.splice(targetIdx, 0, moved);
  return swapped.map((cat, index) => ({
    ...cat,
    sortOrder: index + 1,
  }));
}

/**
 * Pure state transition for Safe Uncategorized category deletion:
 * Removes `categoryId` from `categories` and preserves 100% of every prayer's content,
 * moving all prayers in that category to `categoryId: null` (and `category: null`).
 */
export function deletePrayerCategoryPreservingPrayers(
  categories: readonly PrayerCategoryRecord[],
  prayers: readonly VincentianPrayerItem[],
  categoryId: string
): {
  nextCategories: PrayerCategoryRecord[];
  nextPrayers: VincentianPrayerItem[];
  reassignedCount: number;
} {
  const targetId = categoryId.trim();
  const nextCategories = sortPrayerCategories(categories.filter((c) => c.id !== targetId));
  let reassignedCount = 0;
  const nextPrayers = prayers.map((prayer) => {
    const effectiveCatId = resolvePrayerCategoryId(prayer);
    if (effectiveCatId === targetId) {
      reassignedCount += 1;
      return {
        ...prayer,
        categoryId: null,
        category: null,
      };
    }
    return prayer;
  });

  return {
    nextCategories,
    nextPrayers,
    reassignedCount,
  };
}
