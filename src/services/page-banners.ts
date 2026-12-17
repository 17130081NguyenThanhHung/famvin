import { resolveGlobalContentText } from './global-content-cms';

export type PageBannerId = 'heritage' | 'prayers';

export type BannerImagePosition = 'center' | 'top' | 'bottom';

export interface PageBannerTranslation {
  subtitle?: string;
  title?: string;
  description?: string;
}

export interface PageBannerConfig {
  imageUrl?: string;
  imagePosition?: BannerImagePosition;
  translations?: Record<string, PageBannerTranslation>;
}

export type PageBannersBundle = Partial<Record<PageBannerId, PageBannerConfig>>;

export interface PageBannerDefinition {
  id: PageBannerId;
  defaultImageUrl: string;
  defaultImagePosition: BannerImagePosition;
  defaultImageAlt: { vi: string; en: string };
  label: { vi: string; en: string };
  subtitleKey: string;
  titleKey: string;
  descriptionKey: string;
  supportsTotalSaintsPlaceholder?: boolean;
}

export const PAGE_BANNER_IDS: readonly PageBannerId[] = ['heritage', 'prayers'] as const;

export const DEFAULT_PAGE_BANNERS: Record<PageBannerId, PageBannerDefinition> = {
  heritage: {
    id: 'heritage',
    defaultImageUrl: '/images/st_vincent_heritage_1795740438995.jpg',
    defaultImagePosition: 'top',
    defaultImageAlt: {
      vi: 'Thánh Vinh Sơn Phaolô và Gia đình Vinh Sơn',
      en: 'Saint Vincent de Paul and the Vincentian Family',
    },
    label: {
      vi: 'Banner trang Di Sản',
      en: 'Heritage Page Banner',
    },
    subtitleKey: 'saintsEyebrow',
    titleKey: 'saintsHeading',
    descriptionKey: 'saintsSubtitle',
    supportsTotalSaintsPlaceholder: true,
  },
  prayers: {
    id: 'prayers',
    defaultImageUrl: '/images/miraculous_medal_chapel_1795740438672.jpg',
    defaultImagePosition: 'center',
    defaultImageAlt: {
      vi: 'Nhà nguyện Đức Mẹ Ban Ơn — Rue du Bac, Paris',
      en: 'Chapel of Our Lady of the Miraculous Medal — Rue du Bac, Paris',
    },
    label: {
      vi: 'Banner trang Kinh Nguyện',
      en: 'Prayers Page Banner',
    },
    subtitleKey: 'prayersEyebrow',
    titleKey: 'prayersHeading',
    descriptionKey: 'prayersSubtitle',
  },
};

export interface BannerInterpolationVars {
  totalSaints?: number;
  totalPrayers?: number;
}

export interface ResolvedPageBanner {
  id: PageBannerId;
  subtitle: string;
  title: string;
  description: string;
  rawSubtitle: string;
  rawTitle: string;
  rawDescription: string;
  imageUrl: string;
  imagePosition: BannerImagePosition;
  imageAlt: string;
  isCustomized: boolean;
}

function isValidImagePosition(val: unknown): val is BannerImagePosition {
  return val === 'center' || val === 'top' || val === 'bottom';
}

export function bannerPositionToObjectPosition(pos: BannerImagePosition): string {
  switch (pos) {
    case 'top':
      return 'center 36%';
    case 'bottom':
      return 'center 80%';
    default:
      return 'center center';
  }
}

/**
 * Replaces dynamic database count placeholders (`{n}`, `{{totalSaints}}`, `{totalSaints}`,
 * `{{totalPrayers}}`, `{totalPrayers}`) in banner copy so live counts never go stale.
 */
export function interpolateBannerTemplate(
  text: string,
  vars?: BannerInterpolationVars
): string {
  if (!text) return '';
  let result = text;
  if (typeof vars?.totalSaints === 'number' && Number.isFinite(vars.totalSaints)) {
    const countStr = String(vars.totalSaints);
    result = result
      .replace(/\{\{\s*totalSaints\s*\}\}/gi, countStr)
      .replace(/\{\s*totalSaints\s*\}/gi, countStr)
      .replace(/\{n\}/g, countStr);
  }
  if (typeof vars?.totalPrayers === 'number' && Number.isFinite(vars.totalPrayers)) {
    const countStr = String(vars.totalPrayers);
    result = result
      .replace(/\{\{\s*totalPrayers\s*\}\}/gi, countStr)
      .replace(/\{\s*totalPrayers\s*\}/gi, countStr);
  }
  return result;
}

/**
 * Sanitizes incoming `pageBanners` data from IndexedDB or Firestore into a clean, compact bundle.
 */
export function sanitizePageBannersBundle(raw: unknown): PageBannersBundle {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const src = raw as Record<string, unknown>;
  const out: PageBannersBundle = {};

  for (const id of PAGE_BANNER_IDS) {
    const entry = src[id];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    const cleanConfig: PageBannerConfig = {};

    if (typeof rec.imageUrl === 'string' && rec.imageUrl.trim().length > 0) {
      cleanConfig.imageUrl = rec.imageUrl
        .trim()
        .replace(/^\/src\/assets\/images\//, '/images/');
    }

    if (isValidImagePosition(rec.imagePosition)) {
      cleanConfig.imagePosition = rec.imagePosition;
    }

    if (rec.translations && typeof rec.translations === 'object' && !Array.isArray(rec.translations)) {
      const cleanTranslations: Record<string, PageBannerTranslation> = {};
      for (const [langCode, rawTr] of Object.entries(rec.translations as Record<string, unknown>)) {
        const cleanLang = langCode.trim().toLowerCase();
        if (!cleanLang || !rawTr || typeof rawTr !== 'object' || Array.isArray(rawTr)) continue;
        const tr = rawTr as Record<string, unknown>;
        const cleanTr: PageBannerTranslation = {};
        if (typeof tr.subtitle === 'string' && tr.subtitle.trim().length > 0) {
          cleanTr.subtitle = tr.subtitle.trim();
        }
        if (typeof tr.title === 'string' && tr.title.trim().length > 0) {
          cleanTr.title = tr.title.trim();
        }
        if (typeof tr.description === 'string' && tr.description.trim().length > 0) {
          cleanTr.description = tr.description.trim();
        }
        if (Object.keys(cleanTr).length > 0) {
          cleanTranslations[cleanLang] = cleanTr;
        }
      }
      if (Object.keys(cleanTranslations).length > 0) {
        cleanConfig.translations = cleanTranslations;
      }
    }

    if (
      cleanConfig.imageUrl !== undefined ||
      cleanConfig.imagePosition !== undefined ||
      cleanConfig.translations !== undefined
    ) {
      out[id] = cleanConfig;
    }
  }

  return out;
}

/**
 * Resolves the effective copy and image for a page banner, merging Admin overrides over
 * built-in i18n defaults and interpolating live database counters (`{{totalSaints}}` / `{n}`).
 */
export function resolvePageBanner(
  bannerId: PageBannerId,
  lang: string,
  pageBanners: PageBannersBundle | undefined,
  uiTranslations: Record<string, Record<string, string>> | undefined,
  vars?: BannerInterpolationVars
): ResolvedPageBanner {
  const def = DEFAULT_PAGE_BANNERS[bannerId];
  const normalizedLang = (lang || 'vi').trim().toLowerCase();
  const custom = pageBanners?.[bannerId];
  const customTr = custom?.translations?.[normalizedLang];

  const defaultSubtitle = resolveGlobalContentText(def.subtitleKey, normalizedLang, uiTranslations);
  const defaultTitle = resolveGlobalContentText(def.titleKey, normalizedLang, uiTranslations);
  const defaultDescription = resolveGlobalContentText(
    def.descriptionKey,
    normalizedLang,
    uiTranslations
  );

  const rawSubtitle = customTr?.subtitle?.trim() || defaultSubtitle;
  const rawTitle = customTr?.title?.trim() || defaultTitle;
  const rawDescription = customTr?.description?.trim() || defaultDescription;

  const imageUrl = (custom?.imageUrl?.trim() || def.defaultImageUrl).replace(
    /^\/src\/assets\/images\//,
    '/images/'
  );
  const imagePosition = custom?.imagePosition ?? def.defaultImagePosition;
  const imageAlt = normalizedLang === 'vi' ? def.defaultImageAlt.vi : def.defaultImageAlt.en;

  const isCustomized = isPageBannerCustomized(bannerId, pageBanners);

  return {
    id: bannerId,
    rawSubtitle,
    rawTitle,
    rawDescription,
    subtitle: interpolateBannerTemplate(rawSubtitle, vars),
    title: interpolateBannerTemplate(rawTitle, vars),
    description: interpolateBannerTemplate(rawDescription, vars),
    imageUrl,
    imagePosition,
    imageAlt,
    isCustomized,
  };
}

export function isPageBannerCustomized(
  bannerId: PageBannerId,
  pageBanners: PageBannersBundle | undefined
): boolean {
  const custom = pageBanners?.[bannerId];
  if (!custom) return false;
  if (custom.imageUrl && custom.imageUrl.trim().length > 0) return true;
  if (
    custom.imagePosition &&
    custom.imagePosition !== DEFAULT_PAGE_BANNERS[bannerId].defaultImagePosition
  ) {
    return true;
  }
  if (custom.translations) {
    for (const tr of Object.values(custom.translations)) {
      if (tr?.subtitle?.trim() || tr?.title?.trim() || tr?.description?.trim()) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Pure update helper for saving Admin edits to a specific banner + language.
 */
export function updatePageBannerInBundle(
  prev: PageBannersBundle | undefined,
  bannerId: PageBannerId,
  input: {
    lang: string;
    subtitle: string;
    title: string;
    description: string;
    imageUrl: string;
    imagePosition: BannerImagePosition;
  },
  uiTranslations?: Record<string, Record<string, string>>
): PageBannersBundle {
  const def = DEFAULT_PAGE_BANNERS[bannerId];
  const cleanLang = (input.lang || 'vi').trim().toLowerCase();
  const base = sanitizePageBannersBundle(prev);
  const existing = base[bannerId] ?? {};

  const defaultSubtitle = resolveGlobalContentText(def.subtitleKey, cleanLang, uiTranslations).trim();
  const defaultTitle = resolveGlobalContentText(def.titleKey, cleanLang, uiTranslations).trim();
  const defaultDescription = resolveGlobalContentText(
    def.descriptionKey,
    cleanLang,
    uiTranslations
  ).trim();

  const nextTr: PageBannerTranslation = {};
  const trimmedSub = input.subtitle.trim();
  const trimmedTitle = input.title.trim();
  const trimmedDesc = input.description.trim();

  if (trimmedSub && trimmedSub !== defaultSubtitle) {
    nextTr.subtitle = trimmedSub;
  }
  if (trimmedTitle && trimmedTitle !== defaultTitle) {
    nextTr.title = trimmedTitle;
  }
  if (trimmedDesc && trimmedDesc !== defaultDescription) {
    nextTr.description = trimmedDesc;
  }

  const nextTranslations: Record<string, PageBannerTranslation> = {
    ...(existing.translations ?? {}),
  };
  if (Object.keys(nextTr).length > 0) {
    nextTranslations[cleanLang] = nextTr;
  } else {
    delete nextTranslations[cleanLang];
  }

  const trimmedImg = input.imageUrl.trim();
  const nextConfig: PageBannerConfig = {};
  if (trimmedImg && trimmedImg !== def.defaultImageUrl) {
    nextConfig.imageUrl = trimmedImg;
  }
  if (input.imagePosition && input.imagePosition !== def.defaultImagePosition) {
    nextConfig.imagePosition = input.imagePosition;
  }
  if (Object.keys(nextTranslations).length > 0) {
    nextConfig.translations = nextTranslations;
  }

  const nextBundle: PageBannersBundle = { ...base };
  if (Object.keys(nextConfig).length > 0) {
    nextBundle[bannerId] = nextConfig;
  } else {
    delete nextBundle[bannerId];
  }

  return nextBundle;
}

/**
 * Pure helper to restore a single banner completely back to built-in defaults.
 */
export function resetPageBannerInBundle(
  prev: PageBannersBundle | undefined,
  bannerId: PageBannerId
): PageBannersBundle {
  const next = sanitizePageBannersBundle(prev);
  delete next[bannerId];
  return next;
}
