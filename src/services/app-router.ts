import { isValidLocalDateISO } from '../engine/timezone-clock';
import { toSlug } from '../lib/slug';
import type { AdminTabId } from './admin-auth';
import type { PrayerCategory } from '../types/heritage';
import type { LiturgicalHourType } from '../types/liturgy';

export const DEFAULT_ROUTE_LANG = 'vi';

export const BUILTIN_ROUTE_LANG_CODES = [
  'vi',
  'en',
  'fr',
  'es',
  'it',
  'la',
  'pt',
  'de',
  'pl',
  'ko',
  'ja',
  'zh',
  'tl',
  'id',
] as const;

const BUILTIN_ROUTE_LANG_SET = new Set<string>(BUILTIN_ROUTE_LANG_CODES);

const RESERVED_ROOT_SEGMENTS = new Set<string>([
  'phung-vu',
  'liturgy',
  'di-san',
  'heritage',
  'kinh-nguyen',
  'prayers',
  'admin',
  'login',
  'admin-login',
  'assets',
  'data',
  'api',
]);

export type MainRoute = 'LITURGY' | 'HERITAGE' | 'PRAYERS' | 'ADMIN';
export type LiturgySubModule = 'HOURS' | 'MASS' | 'BOOKMARKS';
export type HeritageSubTab = 'LIBRARY' | 'SAINTS' | 'SUPERIORS' | 'PROVINCES';
export type BrowserNavigationType =
  | 'navigate'
  | 'reload'
  | 'back_forward'
  | 'prerender'
  | 'unknown';

export type ParsedAppRoute =
  | {
      main: 'LITURGY';
      subModule: LiturgySubModule;
      dateISO: string | null;
      hour: LiturgicalHourType | null;
      lang: string | null;
    }
  | {
      main: 'HERITAGE';
      subTab: HeritageSubTab;
      saintSlug: string | null;
      lang: string | null;
    }
  | {
      main: 'PRAYERS';
      category: PrayerCategory | null;
      prayerSlug: string | null;
      lang: string | null;
    }
  | {
      main: 'ADMIN';
      adminTab: AdminTabId | null;
      lang: string | null;
    };

export interface ExtractedLangPath {
  lang: string | null;
  strippedPathname: string;
  hasExplicitPrefix: boolean;
}

export interface InitialBootRouteResolution {
  parsed: ParsedAppRoute;
  effectiveLang: string;
  shouldReplaceUrl: string | null;
  redirectedFromReload: boolean;
  isUnknownRoute: boolean;
}

export const HOUR_TO_SLUG: Record<LiturgicalHourType, string> = {
  OFFICE_OF_READINGS: 'kinh-sach',
  MORNING_PRAYER: 'kinh-sang',
  MIDDAY_TERCE: 'gio-ba',
  MIDDAY_SEXT: 'gio-sau',
  MIDDAY_NONE: 'gio-chin',
  EVENING_PRAYER_1: 'kinh-chieu-1',
  EVENING_PRAYER_2: 'kinh-chieu',
  NIGHT_PRAYER: 'kinh-toi',
};

const SLUG_TO_HOUR: Record<string, LiturgicalHourType> = {
  'kinh-sach': 'OFFICE_OF_READINGS',
  'office-of-readings': 'OFFICE_OF_READINGS',
  'kinh-sang': 'MORNING_PRAYER',
  'morning-prayer': 'MORNING_PRAYER',
  'gio-ba': 'MIDDAY_TERCE',
  'terce': 'MIDDAY_TERCE',
  'gio-sau': 'MIDDAY_SEXT',
  'sext': 'MIDDAY_SEXT',
  'gio-chin': 'MIDDAY_NONE',
  'none': 'MIDDAY_NONE',
  'kinh-chieu-1': 'EVENING_PRAYER_1',
  'kinh-chieu-i': 'EVENING_PRAYER_1',
  'kinh-chieu': 'EVENING_PRAYER_2',
  'kinh-chieu-2': 'EVENING_PRAYER_2',
  'kinh-chieu-ii': 'EVENING_PRAYER_2',
  'evening-prayer': 'EVENING_PRAYER_2',
  'kinh-toi': 'NIGHT_PRAYER',
  'night-prayer': 'NIGHT_PRAYER',
  'compline': 'NIGHT_PRAYER',
};

export const PRAYER_CATEGORY_TO_SLUG: Record<PrayerCategory, string> = {
  DAILY_PRAYER: 'kinh-hang-ngay',
  MIRACULOUS_MEDAL_NOVENA: 'tuan-cuu-nhat',
  LITANY: 'kinh-cau',
  COMMUNITY_RITE: 'nghi-thuc-cong-doan',
};

const SLUG_TO_PRAYER_CATEGORY: Record<string, PrayerCategory> = {
  'kinh-hang-ngay': 'DAILY_PRAYER',
  'daily-prayer': 'DAILY_PRAYER',
  'tuan-cuu-nhat': 'MIRACULOUS_MEDAL_NOVENA',
  'tuan-cuu-nhat-anh-phep-la': 'MIRACULOUS_MEDAL_NOVENA',
  'cuu-nhat': 'MIRACULOUS_MEDAL_NOVENA',
  'novena': 'MIRACULOUS_MEDAL_NOVENA',
  'kinh-cau': 'LITANY',
  'litany': 'LITANY',
  'nghi-thuc-cong-doan': 'COMMUNITY_RITE',
  'nghi-thuc': 'COMMUNITY_RITE',
  'community-rite': 'COMMUNITY_RITE',
};

export const HERITAGE_SUBTAB_TO_SLUG: Record<HeritageSubTab, string | null> = {
  SAINTS: null,
  LIBRARY: 'thu-vien',
  SUPERIORS: 'be-tren-tong-quyen',
  PROVINCES: 'hien-dien-toan-cau',
};

const SLUG_TO_HERITAGE_SUBTAB: Record<string, HeritageSubTab> = {
  'thu-vien': 'LIBRARY',
  'library': 'LIBRARY',
  'be-tren-tong-quyen': 'SUPERIORS',
  'superiors': 'SUPERIORS',
  'hien-dien-toan-cau': 'PROVINCES',
  'provinces': 'PROVINCES',
};

export const ADMIN_TAB_TO_SLUG: Record<AdminTabId, string> = {
  ANALYTICS: 'thong-ke',
  LITURGY_EDITOR: 'phung-vu',
  PRAYER_EDITOR: 'kinh-nguyen',
  BRANCHES_RULES: 'nhanh-hoi-dong',
  HERITAGE_CRUD: 'di-san',
  TRANSLATOR: 'ngon-ngu',
  SIMULATOR: 'gia-lap',
  SYSTEM_CLOUD: 'cai-dat',
  ADMIN_TEAM: 'phan-quyen',
};

const SLUG_TO_ADMIN_TAB: Record<string, AdminTabId> = {
  'thong-ke': 'ANALYTICS',
  'analytics': 'ANALYTICS',
  'phung-vu': 'LITURGY_EDITOR',
  'liturgy': 'LITURGY_EDITOR',
  'kinh-nguyen': 'PRAYER_EDITOR',
  'prayers': 'PRAYER_EDITOR',
  'nhanh-hoi-dong': 'BRANCHES_RULES',
  'nhanh': 'BRANCHES_RULES',
  'branches': 'BRANCHES_RULES',
  'di-san': 'HERITAGE_CRUD',
  'heritage': 'HERITAGE_CRUD',
  'ngon-ngu': 'TRANSLATOR',
  'bien-dich': 'TRANSLATOR',
  'translator': 'TRANSLATOR',
  'gia-lap': 'SIMULATOR',
  'simulator': 'SIMULATOR',
  'cai-dat': 'SYSTEM_CLOUD',
  'he-thong': 'SYSTEM_CLOUD',
  'settings': 'SYSTEM_CLOUD',
  'phan-quyen': 'ADMIN_TEAM',
  'team': 'ADMIN_TEAM',
};

export function normalizeRouteLang(lang?: string | null): string {
  const cleaned = (lang ?? '').trim().toLowerCase();
  if (!cleaned || !/^[a-z]{2}(?:-[a-z]{2})?$/.test(cleaned)) {
    return DEFAULT_ROUTE_LANG;
  }
  return cleaned;
}

export function isRouteLangSegment(
  segment: string | null | undefined,
  extraLangs?: string[]
): boolean {
  if (!segment) return false;
  const cleaned = segment.trim().toLowerCase();
  if (!cleaned || RESERVED_ROOT_SEGMENTS.has(cleaned)) return false;
  if (BUILTIN_ROUTE_LANG_SET.has(cleaned)) return true;
  if (extraLangs && extraLangs.some((code) => code.trim().toLowerCase() === cleaned)) {
    return true;
  }
  return false;
}

function splitPathSegments(pathname: string): string[] {
  const clean = (pathname || '/').split('?')[0].split('#')[0];
  return clean
    .split('/')
    .map((seg) => {
      try {
        return decodeURIComponent(seg).trim();
      } catch {
        return seg.trim();
      }
    })
    .filter(Boolean);
}

/**
 * Extracts an optional leading language prefix (`/:lang/...`) from a browser pathname.
 * Examples:
 * - `/en/di-san/thanh-vinh-son-phaolo` -> `{ lang: 'en', strippedPathname: '/di-san/thanh-vinh-son-phaolo', hasExplicitPrefix: true }`
 * - `/en` -> `{ lang: 'en', strippedPathname: '/', hasExplicitPrefix: true }`
 * - `/di-san/thanh-vinh-son-phaolo` -> `{ lang: null, strippedPathname: '/di-san/thanh-vinh-son-phaolo', hasExplicitPrefix: false }`
 */
export function extractLangFromPathname(
  pathname: string,
  extraLangs?: string[]
): ExtractedLangPath {
  const segments = splitPathSegments(pathname);
  if (segments.length === 0) {
    return { lang: null, strippedPathname: '/', hasExplicitPrefix: false };
  }
  const first = segments[0].toLowerCase();
  if (isRouteLangSegment(first, extraLangs)) {
    const rest = segments.slice(1);
    return {
      lang: first,
      strippedPathname: rest.length > 0 ? `/${rest.join('/')}` : '/',
      hasExplicitPrefix: true,
    };
  }
  return {
    lang: null,
    strippedPathname: `/${segments.join('/')}`,
    hasExplicitPrefix: false,
  };
}

/**
 * Applies or removes the `/:lang` prefix according to canonical i18n URL rules:
 * - Vietnamese (`vi`, default): clean path without prefix (`/`, `/di-san/...`, `/phung-vu/...`).
 * - Other languages (`en`, `fr`, `es`, `it`, `la`, ...): prefixed (`/en`, `/en/di-san/...`, `/fr/kinh-nguyen`).
 * Idempotent: safely replaces any existing language prefix.
 */
export function localizeAppPath(
  pathname: string,
  lang?: string | null,
  extraLangs?: string[]
): string {
  const { strippedPathname } = extractLangFromPathname(pathname, extraLangs);
  const normalizedLang = normalizeRouteLang(lang);
  if (normalizedLang === DEFAULT_ROUTE_LANG) {
    return strippedPathname;
  }
  if (strippedPathname === '/') {
    return `/${normalizedLang}`;
  }
  return `/${normalizedLang}${strippedPathname}`;
}

/**
 * Returns the canonical homepage path for a language (`/` for `vi`, `/en` for `en`, `/fr` for `fr`, ...).
 */
export function buildHomePath(lang?: string | null): string {
  return localizeAppPath('/', lang);
}

/**
 * Strips any legacy `?lang=...` query param while preserving other valid query params.
 */
export function stripLangQueryParam(search: string): string {
  if (!search) return '';
  const params = new URLSearchParams(search);
  if (!params.has('lang')) {
    return search.startsWith('?') ? search : `?${search}`;
  }
  params.delete('lang');
  const next = params.toString();
  return next ? `?${next}` : '';
}

export function hourTypeToSlug(hour: LiturgicalHourType): string {
  return HOUR_TO_SLUG[hour] ?? 'kinh-sang';
}

export function slugToHourType(slug: string | null | undefined): LiturgicalHourType | null {
  if (!slug) return null;
  const key = toSlug(slug);
  return SLUG_TO_HOUR[key] ?? null;
}

export function prayerCategoryToSlug(category: PrayerCategory): string {
  return PRAYER_CATEGORY_TO_SLUG[category];
}

export function slugToPrayerCategory(slug: string | null | undefined): PrayerCategory | null {
  if (!slug) return null;
  const key = toSlug(slug);
  return SLUG_TO_PRAYER_CATEGORY[key] ?? null;
}

export function adminTabToSlug(tab: AdminTabId): string {
  return ADMIN_TAB_TO_SLUG[tab] ?? 'thong-ke';
}

export function slugToAdminTab(slug: string | null | undefined): AdminTabId | null {
  if (!slug) return null;
  const key = toSlug(slug);
  return SLUG_TO_ADMIN_TAB[key] ?? null;
}

function parseLiturgyTailSegment(
  seg: string
): { subModule: LiturgySubModule; hour: LiturgicalHourType | null } | null {
  const norm = toSlug(seg);
  if (norm === 'bai-doc' || norm === 'bai-doc-thanh-le' || norm === 'thanh-le' || norm === 'mass') {
    return { subModule: 'MASS', hour: null };
  }
  if (norm === 'da-luu' || norm === 'bookmarks') {
    return { subModule: 'BOOKMARKS', hour: null };
  }
  const matchedHour = SLUG_TO_HOUR[norm];
  if (matchedHour) {
    return { subModule: 'HOURS', hour: matchedHour };
  }
  return null;
}

/**
 * Checks whether a pathname matches one of the recognized application routes
 * (with or without a leading `/:lang` prefix).
 */
export function isKnownAppPathname(pathname: string, extraLangs?: string[]): boolean {
  const { strippedPathname } = extractLangFromPathname(pathname, extraLangs);
  const segments = splitPathSegments(strippedPathname);
  if (segments.length === 0) return true;

  const root = toSlug(segments[0]);
  if (root === 'login' || root === 'admin-login') {
    return segments.length === 1;
  }
  if (root === 'phung-vu' || root === 'liturgy') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    if (!seg1) return true;
    if (isValidLocalDateISO(seg1)) {
      if (!seg2) return true;
      return parseLiturgyTailSegment(seg2) !== null;
    }
    return parseLiturgyTailSegment(seg1) !== null;
  }
  if (root === 'di-san' || root === 'heritage') {
    return segments.length <= 2;
  }
  if (root === 'kinh-nguyen' || root === 'prayers') {
    return segments.length <= 3;
  }
  if (root === 'admin') {
    if (!segments[1]) return true;
    return slugToAdminTab(segments[1]) !== null;
  }
  return false;
}

/**
 * Parses a browser pathname (with optional `/:lang` prefix) into a strongly-typed
 * multi-level route descriptor.
 */
export function parseAppPathname(
  pathname: string,
  extraLangs?: string[]
): ParsedAppRoute {
  const { lang, strippedPathname } = extractLangFromPathname(pathname, extraLangs);
  const segments = splitPathSegments(strippedPathname);
  if (segments.length === 0) {
    return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null, lang };
  }

  const root = toSlug(segments[0]);

  if (root === 'phung-vu' || root === 'liturgy') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    if (!seg1) {
      return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null, lang };
    }

    if (isValidLocalDateISO(seg1)) {
      if (seg2) {
        const tail = parseLiturgyTailSegment(seg2);
        if (tail) {
          return {
            main: 'LITURGY',
            subModule: tail.subModule,
            dateISO: seg1,
            hour: tail.hour,
            lang,
          };
        }
      }
      return { main: 'LITURGY', subModule: 'HOURS', dateISO: seg1, hour: null, lang };
    }

    // Shorthand: /phung-vu/kinh-sang or /phung-vu/bai-doc
    const directTail = parseLiturgyTailSegment(seg1);
    if (directTail) {
      return {
        main: 'LITURGY',
        subModule: directTail.subModule,
        dateISO: null,
        hour: directTail.hour,
        lang,
      };
    }

    return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null, lang };
  }

  if (root === 'di-san' || root === 'heritage') {
    const seg1 = segments[1];
    if (!seg1) {
      return { main: 'HERITAGE', subTab: 'SAINTS', saintSlug: null, lang };
    }
    const normSeg1 = toSlug(seg1);
    const matchedSubTab = SLUG_TO_HERITAGE_SUBTAB[normSeg1];
    if (matchedSubTab) {
      return { main: 'HERITAGE', subTab: matchedSubTab, saintSlug: null, lang };
    }
    return { main: 'HERITAGE', subTab: 'SAINTS', saintSlug: normSeg1, lang };
  }

  if (root === 'kinh-nguyen' || root === 'prayers') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    if (!seg1) {
      return { main: 'PRAYERS', category: null, prayerSlug: null, lang };
    }

    const matchedCategory = slugToPrayerCategory(seg1);
    if (matchedCategory) {
      return {
        main: 'PRAYERS',
        category: matchedCategory,
        prayerSlug: seg2 ? toSlug(seg2) : null,
        lang,
      };
    }

    // Direct /kinh-nguyen/:prayerSlug
    return {
      main: 'PRAYERS',
      category: null,
      prayerSlug: toSlug(seg1),
      lang,
    };
  }

  if (root === 'admin') {
    const seg1 = segments[1];
    return {
      main: 'ADMIN',
      adminTab: seg1 ? slugToAdminTab(seg1) : null,
      lang,
    };
  }

  return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null, lang };
}

/**
 * Builds canonical nested paths for each of the 4 main workspaces,
 * automatically prefixing non-default languages (`en`, `fr`, `es`, `it`, `la`, ...).
 */
export function buildLiturgyPath(options?: {
  dateISO?: string | null;
  subModule?: LiturgySubModule;
  hour?: LiturgicalHourType | null;
  lang?: string | null;
}): string {
  const dateISO =
    options?.dateISO && isValidLocalDateISO(options.dateISO) ? options.dateISO : null;
  const subModule = options?.subModule ?? 'HOURS';

  let base = '/phung-vu';
  if (subModule === 'MASS') {
    base = dateISO ? `/phung-vu/${dateISO}/bai-doc` : '/phung-vu/bai-doc';
  } else if (subModule === 'BOOKMARKS') {
    base = dateISO ? `/phung-vu/${dateISO}/da-luu` : '/phung-vu/da-luu';
  } else if (dateISO && options?.hour) {
    base = `/phung-vu/${dateISO}/${hourTypeToSlug(options.hour)}`;
  } else if (dateISO) {
    base = `/phung-vu/${dateISO}`;
  } else if (options?.hour) {
    base = `/phung-vu/${hourTypeToSlug(options.hour)}`;
  }

  return localizeAppPath(base, options?.lang);
}

export function buildHeritagePath(options?: {
  subTab?: HeritageSubTab;
  saintSlug?: string | null;
  lang?: string | null;
}): string {
  const subTab = options?.subTab ?? 'SAINTS';
  let base = '/di-san';
  if (subTab !== 'SAINTS') {
    const slug = HERITAGE_SUBTAB_TO_SLUG[subTab];
    base = slug ? `/di-san/${slug}` : '/di-san';
  } else {
    const saintSlug = options?.saintSlug ? toSlug(options.saintSlug) : '';
    base = saintSlug ? `/di-san/${saintSlug}` : '/di-san';
  }
  return localizeAppPath(base, options?.lang);
}

export function buildPrayersPath(options?: {
  category?: PrayerCategory | 'ALL' | null;
  prayerSlug?: string | null;
  lang?: string | null;
}): string {
  const category =
    options?.category && options.category !== 'ALL' ? options.category : null;
  const prayerSlug = options?.prayerSlug ? toSlug(options.prayerSlug) : '';

  let base = '/kinh-nguyen';
  if (category && prayerSlug) {
    base = `/kinh-nguyen/${prayerCategoryToSlug(category)}/${prayerSlug}`;
  } else if (category) {
    base = `/kinh-nguyen/${prayerCategoryToSlug(category)}`;
  } else if (prayerSlug) {
    base = `/kinh-nguyen/${prayerSlug}`;
  }
  return localizeAppPath(base, options?.lang);
}

export function buildAdminPath(
  tab?: AdminTabId | null,
  lang?: string | null
): string {
  const base = tab ? `/admin/${adminTabToSlug(tab)}` : '/admin';
  return localizeAppPath(base, lang);
}

/**
 * Detects whether the current page load was a browser Reload (F5 / Refresh button)
 * vs. a direct navigation / shared deep link.
 */
export function detectBrowserNavigationType(): BrowserNavigationType {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return 'unknown';
  }
  try {
    if (typeof performance.getEntriesByType === 'function') {
      const entries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const navType = entries?.[0]?.type;
      if (
        navType === 'navigate' ||
        navType === 'reload' ||
        navType === 'back_forward' ||
        navType === 'prerender'
      ) {
        return navType;
      }
    }
    const legacyNav = (performance as unknown as { navigation?: { type?: number } }).navigation;
    if (legacyNav?.type === 1) return 'reload';
    if (legacyNav?.type === 2) return 'back_forward';
    if (legacyNav?.type === 0) return 'navigate';
  } catch {
    // ignore
  }
  return 'unknown';
}

function hasDeepLinkQueryParams(search?: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search);
  return Boolean(params.get('open') || params.get('view') || params.get('prayer'));
}

/**
 * Distinguishes shared detail deep links (a specific Saint profile, Prayer,
 * specific Liturgical date/hour/Mass reading, or Admin workspace) from top-level
 * listing pages (`/di-san`, `/kinh-nguyen`, `/phung-vu`, category lists).
 */
export function isDetailDeepLinkRoute(
  parsed: ParsedAppRoute,
  search?: string
): boolean {
  if (hasDeepLinkQueryParams(search)) return true;
  if (parsed.main === 'ADMIN') return true;
  if (parsed.main === 'HERITAGE') {
    return Boolean(parsed.saintSlug);
  }
  if (parsed.main === 'PRAYERS') {
    return Boolean(parsed.prayerSlug);
  }
  // LITURGY
  return Boolean(parsed.dateISO || parsed.hour || parsed.subModule !== 'HOURS');
}

/**
 * Resolves the initial boot route, language, and any canonical URL replacement:
 * - Direct deep links (e.g. `/di-san/thanh-vinh-son-phaolo`, `/en/kinh-nguyen`, `/en/di-san`)
 *   render the exact target page in the URL's language.
 * - Browser Reload (F5) on a non-detail listing page (e.g. `/di-san`, `/en/kinh-nguyen`, `/phung-vu`)
 *   smoothly returns to the clean homepage for the active language (`/` or `/en`) without 404/blank page.
 * - Browser Reload on a detail page (e.g. `/en/di-san/thanh-vinh-son-phaolo`, `/phung-vu/2026-12-10/kinh-chieu`,
 *   `/admin/di-san`) preserves the detail view cleanly.
 * - Unrecognized paths (e.g. `/en/does-not-exist`) gracefully recover to the language homepage (`/en`).
 * - Redundant `/vi/...` prefixes and legacy `?lang=en` query params are normalized cleanly.
 */
export function resolveInitialBootRoute(options: {
  pathname: string;
  search: string;
  navigationType: BrowserNavigationType;
  extraLangs?: string[];
}): InitialBootRouteResolution {
  const { pathname, search, navigationType, extraLangs } = options;
  const extracted = extractLangFromPathname(pathname, extraLangs);
  const params = new URLSearchParams(search || '');
  const queryLangRaw = params.get('lang')?.trim().toLowerCase() || null;
  const queryLang =
    queryLangRaw && isRouteLangSegment(queryLangRaw, extraLangs)
      ? queryLangRaw
      : null;

  const effectiveLang = normalizeRouteLang(extracted.lang ?? queryLang ?? DEFAULT_ROUTE_LANG);
  const effectiveLangTag = effectiveLang === DEFAULT_ROUTE_LANG ? null : effectiveLang;
  const parsed = parseAppPathname(pathname, extraLangs);
  const known = isKnownAppPathname(pathname, extraLangs);
  const strippedNorm = extracted.strippedPathname.toLowerCase().replace(/\/+$/, '') || '/';
  const isLoginPath = strippedNorm === '/login' || strippedNorm === '/admin-login';

  // 1. Unknown / 404 path -> gracefully recover to language home
  if (!known) {
    const home = buildHomePath(effectiveLang);
    return {
      parsed: {
        main: 'LITURGY',
        subModule: 'HOURS',
        dateISO: null,
        hour: null,
        lang: effectiveLangTag,
      },
      effectiveLang,
      shouldReplaceUrl: home,
      redirectedFromReload: false,
      isUnknownRoute: true,
    };
  }

  // 2. Preserve /login or /en/login verbatim (just strip redundant /vi prefix)
  if (isLoginPath) {
    const canonicalLogin = localizeAppPath(strippedNorm, effectiveLang, extraLangs);
    const cleanedSearch = stripLangQueryParam(search);
    const desired = `${canonicalLogin}${cleanedSearch}`;
    const current = `${pathname || '/'}${search || ''}`;
    return {
      parsed: { ...parsed, lang: effectiveLangTag },
      effectiveLang,
      shouldReplaceUrl: desired !== current ? desired : null,
      redirectedFromReload: false,
      isUnknownRoute: false,
    };
  }

  // 3. Reload (F5) on a non-detail main listing page -> smoothly redirect to clean language home
  const isAtBareHome = strippedNorm === '/';
  if (
    navigationType === 'reload' &&
    !isAtBareHome &&
    !isDetailDeepLinkRoute(parsed, search)
  ) {
    const home = buildHomePath(effectiveLang);
    return {
      parsed: {
        main: 'LITURGY',
        subModule: 'HOURS',
        dateISO: null,
        hour: null,
        lang: effectiveLangTag,
      },
      effectiveLang,
      shouldReplaceUrl: home,
      redirectedFromReload: true,
      isUnknownRoute: false,
    };
  }

  // 4. Direct navigation or Reload on a detail route: preserve exact view,
  //    normalizing redundant `/vi/...` or legacy `?lang=en` cleanly
  const canonicalPath = localizeAppPath(extracted.strippedPathname, effectiveLang, extraLangs);
  const cleanedSearch = stripLangQueryParam(search);
  const desired = `${canonicalPath}${cleanedSearch}`;
  const current = `${pathname || '/'}${search || ''}`;
  const needsCanonicalNormalize =
    (extracted.hasExplicitPrefix && extracted.lang === DEFAULT_ROUTE_LANG) ||
    Boolean(queryLang);

  return {
    parsed: { ...parsed, lang: effectiveLangTag },
    effectiveLang,
    shouldReplaceUrl: needsCanonicalNormalize && desired !== current ? desired : null,
    redirectedFromReload: false,
    isUnknownRoute: false,
  };
}

/**
 * Safely updates browser URL via history.pushState or history.replaceState
 * without creating duplicate history entries when the target path is unchanged.
 */
export function syncBrowserUrl(
  nextPath: string,
  mode: 'push' | 'replace' = 'push'
): void {
  if (typeof window === 'undefined') return;
  const normalizedNext = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === normalizedNext) return;
  if (mode === 'replace') {
    window.history.replaceState(null, '', normalizedNext);
  } else {
    window.history.pushState(null, '', normalizedNext);
  }
}

/**
 * Builds an absolute URL from a relative app path using the current browser origin
 * (or an explicit origin for unit tests).
 */
export function buildAbsoluteAppUrl(path: string, origin?: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base =
    origin !== undefined
      ? origin.replace(/\/+$/, '')
      : typeof window !== 'undefined'
        ? window.location.origin.replace(/\/+$/, '')
        : '';
  return `${base}${cleanPath}`;
}
