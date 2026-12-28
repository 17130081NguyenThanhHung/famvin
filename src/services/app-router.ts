import {
  DEFAULT_LITURGICAL_TIMEZONE,
  getLocalClockSnapshot,
  isValidLocalDateISO,
} from '../engine/timezone-clock';
import {
  findPrayerBySlug,
  findSaintBySlug,
  getPrayerRouteSlug,
  getSaintRouteSlug,
  toSlug,
} from '../lib/slug';
import type { AdminTabId } from './admin-auth';
import type {
  BuiltInPrayerCategory,
  PrayerCategory,
  PrayerCategoryRecord,
  SaintProfile,
  VincentianPrayerItem,
} from '../types/heritage';
import type { LiturgicalHourType } from '../types/liturgy';
import {
  UNCATEGORIZED_PRAYER_CATEGORY_ID,
  findPrayerCategoryBySlug,
  getPrayerCategoryRouteSlug,
  getUncategorizedRouteSlug,
  isUncategorizedCategorySlug,
  resolvePrayerCategoryId,
} from './prayer-categories';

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

export type LocalizedDictLang = 'vi' | 'en' | 'fr' | 'es' | 'it' | 'la';
export type MainRoute = 'LITURGY' | 'HERITAGE' | 'PRAYERS' | 'ADMIN';
export type LiturgySubModule = 'HOURS' | 'MISSAL' | 'MASS' | 'BOOKMARKS';
export type HeritageSubTab = 'LIBRARY' | 'SAINTS' | 'SUPERIORS' | 'PROVINCES';
export type BrowserNavigationType =
  | 'navigate'
  | 'reload'
  | 'back_forward'
  | 'prerender'
  | 'unknown';

/**
 * Localized Route Dictionary: maps every top-level section to its canonical URL slug per language.
 */
export const ROOT_SEGMENTS_BY_LANG: Record<LocalizedDictLang, Record<MainRoute, string>> = {
  vi: {
    LITURGY: 'phung-vu',
    HERITAGE: 'di-san',
    PRAYERS: 'kinh-nguyen',
    ADMIN: 'admin',
  },
  en: {
    LITURGY: 'liturgy',
    HERITAGE: 'heritage',
    PRAYERS: 'prayers',
    ADMIN: 'admin',
  },
  fr: {
    LITURGY: 'liturgie',
    HERITAGE: 'heritage',
    PRAYERS: 'prieres',
    ADMIN: 'admin',
  },
  es: {
    LITURGY: 'liturgia',
    HERITAGE: 'patrimonio',
    PRAYERS: 'oraciones',
    ADMIN: 'admin',
  },
  it: {
    LITURGY: 'liturgia',
    HERITAGE: 'patrimonio',
    PRAYERS: 'preghiere',
    ADMIN: 'admin',
  },
  la: {
    LITURGY: 'liturgia',
    HERITAGE: 'hereditas',
    PRAYERS: 'preces',
    ADMIN: 'admin',
  },
};

export const LITURGY_SUBMODULE_SLUGS_BY_LANG: Record<
  LocalizedDictLang,
  { MISSAL: string; MASS: string; BOOKMARKS: string }
> = {
  vi: { MISSAL: 'sach-le', MASS: 'bai-doc', BOOKMARKS: 'da-luu' },
  en: { MISSAL: 'missal', MASS: 'readings', BOOKMARKS: 'bookmarks' },
  fr: { MISSAL: 'missel', MASS: 'lectures', BOOKMARKS: 'favoris' },
  es: { MISSAL: 'misal', MASS: 'lecturas', BOOKMARKS: 'marcadores' },
  it: { MISSAL: 'messale', MASS: 'letture', BOOKMARKS: 'segnalibri' },
  la: { MISSAL: 'missale', MASS: 'lectiones', BOOKMARKS: 'signa' },
};

export const HOUR_SLUGS_BY_LANG: Record<
  LocalizedDictLang,
  Record<LiturgicalHourType, string>
> = {
  vi: {
    OFFICE_OF_READINGS: 'kinh-sach',
    MORNING_PRAYER: 'kinh-sang',
    MIDDAY_TERCE: 'gio-ba',
    MIDDAY_SEXT: 'gio-sau',
    MIDDAY_NONE: 'gio-chin',
    EVENING_PRAYER_1: 'kinh-chieu-1',
    EVENING_PRAYER_2: 'kinh-chieu',
    NIGHT_PRAYER: 'kinh-toi',
  },
  en: {
    OFFICE_OF_READINGS: 'office-of-readings',
    MORNING_PRAYER: 'morning-prayer',
    MIDDAY_TERCE: 'midmorning',
    MIDDAY_SEXT: 'midday',
    MIDDAY_NONE: 'midafternoon',
    EVENING_PRAYER_1: 'first-vespers',
    EVENING_PRAYER_2: 'evening-prayer',
    NIGHT_PRAYER: 'night-prayer',
  },
  fr: {
    OFFICE_OF_READINGS: 'office-des-lectures',
    MORNING_PRAYER: 'laudes',
    MIDDAY_TERCE: 'tierce',
    MIDDAY_SEXT: 'sexte',
    MIDDAY_NONE: 'none',
    EVENING_PRAYER_1: 'premieres-vepres',
    EVENING_PRAYER_2: 'vepres',
    NIGHT_PRAYER: 'complies',
  },
  es: {
    OFFICE_OF_READINGS: 'oficio-de-lectura',
    MORNING_PRAYER: 'laudes',
    MIDDAY_TERCE: 'tercia',
    MIDDAY_SEXT: 'sexta',
    MIDDAY_NONE: 'nona',
    EVENING_PRAYER_1: 'primeras-visperas',
    EVENING_PRAYER_2: 'visperas',
    NIGHT_PRAYER: 'completas',
  },
  it: {
    OFFICE_OF_READINGS: 'ufficio-delle-letture',
    MORNING_PRAYER: 'lodi',
    MIDDAY_TERCE: 'terza',
    MIDDAY_SEXT: 'sesta',
    MIDDAY_NONE: 'nona',
    EVENING_PRAYER_1: 'primi-vespri',
    EVENING_PRAYER_2: 'vespri',
    NIGHT_PRAYER: 'compieta',
  },
  la: {
    OFFICE_OF_READINGS: 'officium-lectionis',
    MORNING_PRAYER: 'laudes',
    MIDDAY_TERCE: 'tertia',
    MIDDAY_SEXT: 'sexta',
    MIDDAY_NONE: 'nona',
    EVENING_PRAYER_1: 'vesperae-1',
    EVENING_PRAYER_2: 'vesperae',
    NIGHT_PRAYER: 'completorium',
  },
};

export const HERITAGE_SUBTAB_SLUGS_BY_LANG: Record<
  LocalizedDictLang,
  Record<HeritageSubTab, string | null>
> = {
  vi: {
    SAINTS: null,
    LIBRARY: 'thu-vien',
    SUPERIORS: 'be-tren-tong-quyen',
    PROVINCES: 'hien-dien-toan-cau',
  },
  en: {
    SAINTS: null,
    LIBRARY: 'library',
    SUPERIORS: 'superiors-general',
    PROVINCES: 'global-presence',
  },
  fr: {
    SAINTS: null,
    LIBRARY: 'bibliotheque',
    SUPERIORS: 'superieurs-generaux',
    PROVINCES: 'presence-mondiale',
  },
  es: {
    SAINTS: null,
    LIBRARY: 'biblioteca',
    SUPERIORS: 'superiores-generales',
    PROVINCES: 'presencia-global',
  },
  it: {
    SAINTS: null,
    LIBRARY: 'biblioteca',
    SUPERIORS: 'superiori-generali',
    PROVINCES: 'presenza-globale',
  },
  la: {
    SAINTS: null,
    LIBRARY: 'bibliotheca',
    SUPERIORS: 'superiores-generales',
    PROVINCES: 'praesentia-mundialis',
  },
};

export const PRAYER_CATEGORY_SLUGS_BY_LANG: Record<
  LocalizedDictLang,
  Record<BuiltInPrayerCategory, string>
> = {
  vi: {
    DAILY_PRAYER: 'kinh-hang-ngay',
    MIRACULOUS_MEDAL_NOVENA: 'tuan-cuu-nhat',
    LITANY: 'kinh-cau',
    COMMUNITY_RITE: 'nghi-thuc-cong-doan',
  },
  en: {
    DAILY_PRAYER: 'daily-prayers',
    MIRACULOUS_MEDAL_NOVENA: 'miraculous-medal-novena',
    LITANY: 'litanies',
    COMMUNITY_RITE: 'community-rites',
  },
  fr: {
    DAILY_PRAYER: 'prieres-quotidiennes',
    MIRACULOUS_MEDAL_NOVENA: 'neuvaine',
    LITANY: 'litanies',
    COMMUNITY_RITE: 'rites-communautaires',
  },
  es: {
    DAILY_PRAYER: 'oraciones-diarias',
    MIRACULOUS_MEDAL_NOVENA: 'novena',
    LITANY: 'letanias',
    COMMUNITY_RITE: 'ritos-comunitarios',
  },
  it: {
    DAILY_PRAYER: 'preghiere-quotidiane',
    MIRACULOUS_MEDAL_NOVENA: 'novena',
    LITANY: 'litanie',
    COMMUNITY_RITE: 'riti-comunitari',
  },
  la: {
    DAILY_PRAYER: 'preces-cotidianae',
    MIRACULOUS_MEDAL_NOVENA: 'novena',
    LITANY: 'litaniae',
    COMMUNITY_RITE: 'ritus-communitatis',
  },
};

export const ADMIN_TAB_SLUGS_BY_LANG: Record<
  LocalizedDictLang,
  Record<AdminTabId, string>
> = {
  vi: {
    ANALYTICS: 'thong-ke',
    LITURGY_EDITOR: 'phung-vu',
    PRAYER_EDITOR: 'kinh-nguyen',
    BRANCHES_RULES: 'nhanh-hoi-dong',
    HERITAGE_CRUD: 'di-san',
    CHURCH_SAINT_BIOS: 'tieu-su-lich-chung',
    TRANSLATOR: 'ngon-ngu',
    SIMULATOR: 'gia-lap',
    SYSTEM_CLOUD: 'cai-dat',
    ADMIN_TEAM: 'phan-quyen',
  },
  en: {
    ANALYTICS: 'analytics',
    LITURGY_EDITOR: 'liturgy',
    PRAYER_EDITOR: 'prayers',
    BRANCHES_RULES: 'branches',
    HERITAGE_CRUD: 'heritage',
    CHURCH_SAINT_BIOS: 'general-calendar-bios',
    TRANSLATOR: 'languages',
    SIMULATOR: 'simulator',
    SYSTEM_CLOUD: 'settings',
    ADMIN_TEAM: 'team',
  },
  fr: {
    ANALYTICS: 'statistiques',
    LITURGY_EDITOR: 'liturgie',
    PRAYER_EDITOR: 'prieres',
    BRANCHES_RULES: 'branches',
    HERITAGE_CRUD: 'heritage',
    CHURCH_SAINT_BIOS: 'biographies-calendrier-general',
    TRANSLATOR: 'langues',
    SIMULATOR: 'simulateur',
    SYSTEM_CLOUD: 'parametres',
    ADMIN_TEAM: 'equipe',
  },
  es: {
    ANALYTICS: 'estadisticas',
    LITURGY_EDITOR: 'liturgia',
    PRAYER_EDITOR: 'oraciones',
    BRANCHES_RULES: 'ramas',
    HERITAGE_CRUD: 'patrimonio',
    CHURCH_SAINT_BIOS: 'biografias-calendario-general',
    TRANSLATOR: 'idiomas',
    SIMULATOR: 'simulador',
    SYSTEM_CLOUD: 'ajustes',
    ADMIN_TEAM: 'equipo',
  },
  it: {
    ANALYTICS: 'statistiche',
    LITURGY_EDITOR: 'liturgia',
    PRAYER_EDITOR: 'preghiere',
    BRANCHES_RULES: 'rami',
    HERITAGE_CRUD: 'patrimonio',
    CHURCH_SAINT_BIOS: 'biografie-calendario-generale',
    TRANSLATOR: 'lingue',
    SIMULATOR: 'simulatore',
    SYSTEM_CLOUD: 'impostazioni',
    ADMIN_TEAM: 'squadra',
  },
  la: {
    ANALYTICS: 'statistica',
    LITURGY_EDITOR: 'liturgia',
    PRAYER_EDITOR: 'preces',
    BRANCHES_RULES: 'rami',
    HERITAGE_CRUD: 'hereditas',
    CHURCH_SAINT_BIOS: 'biographiae-calendarii-generalis',
    TRANSLATOR: 'linguae',
    SIMULATOR: 'simulator',
    SYSTEM_CLOUD: 'configurationes',
    ADMIN_TEAM: 'administratores',
  },
};

// Legacy exports kept for backward compatibility
export const HOUR_TO_SLUG = HOUR_SLUGS_BY_LANG.vi;
export const PRAYER_CATEGORY_TO_SLUG = PRAYER_CATEGORY_SLUGS_BY_LANG.vi;
export const HERITAGE_SUBTAB_TO_SLUG = HERITAGE_SUBTAB_SLUGS_BY_LANG.vi;
export const ADMIN_TAB_TO_SLUG = ADMIN_TAB_SLUGS_BY_LANG.vi;

function resolveDictLang(lang?: string | null): LocalizedDictLang {
  const norm = normalizeRouteLang(lang);
  if (
    norm === 'vi' ||
    norm === 'en' ||
    norm === 'fr' ||
    norm === 'es' ||
    norm === 'it' ||
    norm === 'la'
  ) {
    return norm;
  }
  return 'en';
}

// Build complete multi-language reverse lookup maps + legacy aliases
const ROOT_SLUG_TO_MAIN: Record<string, MainRoute> = {
  'quan-tri': 'ADMIN',
};
for (const table of Object.values(ROOT_SEGMENTS_BY_LANG)) {
  for (const [routeKey, slug] of Object.entries(table)) {
    ROOT_SLUG_TO_MAIN[slug] = routeKey as MainRoute;
  }
}

const MISSAL_SUBMODULE_SLUGS = new Set<string>([
  'sach-le',
  'sach-le-vinh-son',
  'missal',
  'vincentian-missal',
  'missel',
  'misal',
  'messale',
  'missale',
  ...Object.values(LITURGY_SUBMODULE_SLUGS_BY_LANG).map((entry) => entry.MISSAL),
]);

const MASS_SUBMODULE_SLUGS = new Set<string>([
  'bai-doc',
  'bai-doc-thanh-le',
  'thanh-le',
  'mass',
  'mass-readings',
  ...Object.values(LITURGY_SUBMODULE_SLUGS_BY_LANG).map((entry) => entry.MASS),
]);

const BOOKMARKS_SUBMODULE_SLUGS = new Set<string>([
  'da-luu',
  'bookmarks',
  ...Object.values(LITURGY_SUBMODULE_SLUGS_BY_LANG).map((entry) => entry.BOOKMARKS),
]);

const SLUG_TO_HOUR: Record<string, LiturgicalHourType> = {
  'terce': 'MIDDAY_TERCE',
  'sext': 'MIDDAY_SEXT',
  'none': 'MIDDAY_NONE',
  'kinh-chieu-i': 'EVENING_PRAYER_1',
  'kinh-chieu-2': 'EVENING_PRAYER_2',
  'kinh-chieu-ii': 'EVENING_PRAYER_2',
  'second-vespers': 'EVENING_PRAYER_2',
  'vespers': 'EVENING_PRAYER_2',
  'compline': 'NIGHT_PRAYER',
};
for (const table of Object.values(HOUR_SLUGS_BY_LANG)) {
  for (const [hourKey, slug] of Object.entries(table)) {
    SLUG_TO_HOUR[slug] = hourKey as LiturgicalHourType;
  }
}

const SLUG_TO_PRAYER_CATEGORY: Record<string, PrayerCategory> = {
  'daily-prayer': 'DAILY_PRAYER',
  'tuan-cuu-nhat-anh-phep-la': 'MIRACULOUS_MEDAL_NOVENA',
  'cuu-nhat': 'MIRACULOUS_MEDAL_NOVENA',
  'novena': 'MIRACULOUS_MEDAL_NOVENA',
  'litany': 'LITANY',
  'nghi-thuc': 'COMMUNITY_RITE',
  'community-rite': 'COMMUNITY_RITE',
};
for (const table of Object.values(PRAYER_CATEGORY_SLUGS_BY_LANG)) {
  for (const [catKey, slug] of Object.entries(table)) {
    SLUG_TO_PRAYER_CATEGORY[slug] = catKey as PrayerCategory;
  }
}

const SLUG_TO_HERITAGE_SUBTAB: Record<string, HeritageSubTab> = {
  'superiors': 'SUPERIORS',
  'provinces': 'PROVINCES',
};
for (const table of Object.values(HERITAGE_SUBTAB_SLUGS_BY_LANG)) {
  for (const [tabKey, slug] of Object.entries(table)) {
    if (slug) {
      SLUG_TO_HERITAGE_SUBTAB[slug] = tabKey as HeritageSubTab;
    }
  }
}

const SLUG_TO_ADMIN_TAB: Record<string, AdminTabId> = {
  'nhanh': 'BRANCHES_RULES',
  'bien-dich': 'TRANSLATOR',
  'translator': 'TRANSLATOR',
  'he-thong': 'SYSTEM_CLOUD',
  'church-saint-bios': 'CHURCH_SAINT_BIOS',
  'lich-chung': 'CHURCH_SAINT_BIOS',
};
for (const table of Object.values(ADMIN_TAB_SLUGS_BY_LANG)) {
  for (const [tabKey, slug] of Object.entries(table)) {
    SLUG_TO_ADMIN_TAB[slug] = tabKey as AdminTabId;
  }
}

const RESERVED_ROOT_SEGMENTS = new Set<string>([
  ...Object.keys(ROOT_SLUG_TO_MAIN),
  'login',
  'admin-login',
  'assets',
  'data',
  'api',
]);

export type ParsedAppRoute =
  | {
      main: 'LITURGY';
      subModule: LiturgySubModule;
      dateISO: string | null;
      hour: LiturgicalHourType | null;
      missalSaintSlug?: string | null;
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
 * Applies or removes the `/:lang` prefix on an already-built path:
 * - Vietnamese (`vi`, default): clean path without prefix (`/`, `/di-san/...`).
 * - Other languages (`en`, `fr`, `es`, `it`, `la`, ...): prefixed (`/en`, `/en/heritage/...`).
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
 * Returns the canonical homepage path for a language (`/` for `vi`, `/en` for `en`, `/fr` for `fr`, `/la` for `la`, ...).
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

export function rootSegmentForLang(route: MainRoute, lang?: string | null): string {
  return ROOT_SEGMENTS_BY_LANG[resolveDictLang(lang)][route];
}

export function hourTypeToSlug(hour: LiturgicalHourType, lang?: string | null): string {
  const dict = HOUR_SLUGS_BY_LANG[resolveDictLang(lang)];
  return dict[hour] ?? dict.MORNING_PRAYER;
}

export function slugToHourType(slug: string | null | undefined): LiturgicalHourType | null {
  if (!slug) return null;
  const key = toSlug(slug);
  return SLUG_TO_HOUR[key] ?? null;
}

export function prayerCategoryToSlug(
  category: PrayerCategory,
  lang?: string | null,
  prayerCategories?: readonly PrayerCategoryRecord[]
): string {
  if (category === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
    return getUncategorizedRouteSlug(lang);
  }
  if (prayerCategories && prayerCategories.length > 0) {
    const dynamicMatch = prayerCategories.find((c) => c.id === category);
    if (dynamicMatch) {
      return getPrayerCategoryRouteSlug(dynamicMatch, lang);
    }
  }
  const dict = PRAYER_CATEGORY_SLUGS_BY_LANG[resolveDictLang(lang)];
  const builtIn = dict[category as BuiltInPrayerCategory];
  return builtIn ?? toSlug(category);
}

export function slugToPrayerCategory(
  slug: string | null | undefined,
  prayerCategories?: readonly PrayerCategoryRecord[]
): PrayerCategory | null {
  if (!slug) return null;
  if (isUncategorizedCategorySlug(slug)) {
    return UNCATEGORIZED_PRAYER_CATEGORY_ID;
  }
  if (prayerCategories && prayerCategories.length > 0) {
    const dynamicMatch = findPrayerCategoryBySlug(prayerCategories, slug);
    if (dynamicMatch) {
      return dynamicMatch.id;
    }
  }
  const key = toSlug(slug);
  return SLUG_TO_PRAYER_CATEGORY[key] ?? null;
}

export function heritageSubTabToSlug(subTab: HeritageSubTab, lang?: string | null): string | null {
  return HERITAGE_SUBTAB_SLUGS_BY_LANG[resolveDictLang(lang)][subTab];
}

export function adminTabToSlug(tab: AdminTabId, lang?: string | null): string {
  const dict = ADMIN_TAB_SLUGS_BY_LANG[resolveDictLang(lang)];
  return dict[tab] ?? dict.ANALYTICS;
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
  if (MISSAL_SUBMODULE_SLUGS.has(norm)) {
    return { subModule: 'MISSAL', hour: null };
  }
  if (MASS_SUBMODULE_SLUGS.has(norm)) {
    return { subModule: 'MASS', hour: null };
  }
  if (BOOKMARKS_SUBMODULE_SLUGS.has(norm)) {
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
 * in ANY supported language (with or without a leading `/:lang` prefix).
 */
export function isKnownAppPathname(pathname: string, extraLangs?: string[]): boolean {
  const { strippedPathname } = extractLangFromPathname(pathname, extraLangs);
  const segments = splitPathSegments(strippedPathname);
  if (segments.length === 0) return true;

  const root = toSlug(segments[0]);
  if (root === 'login' || root === 'admin-login') {
    return segments.length === 1;
  }

  const matchedMain = ROOT_SLUG_TO_MAIN[root];
  if (matchedMain === 'LITURGY') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    const seg3 = segments[3];
    if (!seg1) return true;
    if (isValidLocalDateISO(seg1)) {
      if (!seg2) return true;
      const tail = parseLiturgyTailSegment(seg2);
      if (!tail) return false;
      if (tail.subModule === 'MISSAL') {
        return segments.length <= 4;
      }
      return !seg3;
    }
    const directTail = parseLiturgyTailSegment(seg1);
    if (!directTail) return false;
    if (directTail.subModule === 'MISSAL') {
      return segments.length <= 3;
    }
    return !seg2;
  }
  if (matchedMain === 'HERITAGE') {
    return segments.length <= 2;
  }
  if (matchedMain === 'PRAYERS') {
    return segments.length <= 3;
  }
  if (matchedMain === 'ADMIN') {
    if (!segments[1]) return true;
    return slugToAdminTab(segments[1]) !== null;
  }
  return false;
}

/**
 * Parses a browser pathname in ANY supported language (with or without `/:lang` prefix)
 * into a strongly-typed logical route descriptor (`routeKey` + sub-module/item slug + `lang`).
 */
export function parseAppPathname(
  pathname: string,
  extraLangs?: string[],
  prayerCategories?: readonly PrayerCategoryRecord[]
): ParsedAppRoute {
  const { lang, strippedPathname } = extractLangFromPathname(pathname, extraLangs);
  const segments = splitPathSegments(strippedPathname);
  if (segments.length === 0) {
    return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null, lang };
  }

  const root = toSlug(segments[0]);
  const matchedMain = ROOT_SLUG_TO_MAIN[root];

  if (matchedMain === 'LITURGY') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    const seg3 = segments[3];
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
            dateISO: tail.subModule === 'MISSAL' ? null : seg1,
            hour: tail.hour,
            ...(tail.subModule === 'MISSAL'
              ? { missalSaintSlug: seg3 ? toSlug(seg3) : null }
              : {}),
            lang,
          };
        }
      }
      return { main: 'LITURGY', subModule: 'HOURS', dateISO: seg1, hour: null, lang };
    }

    // Shorthand: /phung-vu/sach-le/:saintSlug, /en/liturgy/missal/:saintSlug, /phung-vu/kinh-sang, /en/liturgy/readings
    const directTail = parseLiturgyTailSegment(seg1);
    if (directTail) {
      return {
        main: 'LITURGY',
        subModule: directTail.subModule,
        dateISO: null,
        hour: directTail.hour,
        ...(directTail.subModule === 'MISSAL'
          ? { missalSaintSlug: seg2 ? toSlug(seg2) : null }
          : {}),
        lang,
      };
    }

    return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null, lang };
  }

  if (matchedMain === 'HERITAGE') {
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

  if (matchedMain === 'PRAYERS') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    if (!seg1) {
      return { main: 'PRAYERS', category: null, prayerSlug: null, lang };
    }

    const matchedCategory = slugToPrayerCategory(seg1, prayerCategories);
    if (matchedCategory) {
      return {
        main: 'PRAYERS',
        category: matchedCategory,
        prayerSlug: seg2 ? toSlug(seg2) : null,
        lang,
      };
    }

    // If a 2-segment path arrived with a custom dynamic category slug before hydration,
    // still preserve the prayer slug in segment 2 so the prayer resolves immediately.
    if (seg2) {
      return {
        main: 'PRAYERS',
        category: null,
        prayerSlug: toSlug(seg2),
        lang,
      };
    }

    // Direct /kinh-nguyen/:prayerSlug or /en/prayers/:prayerSlug
    return {
      main: 'PRAYERS',
      category: null,
      prayerSlug: toSlug(seg1),
      lang,
    };
  }

  if (matchedMain === 'ADMIN') {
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
 * Builds canonical localized nested paths for Liturgy:
 * - vi: `/phung-vu`, `/phung-vu/2026-12-10/kinh-sang`, `/phung-vu/2026-12-10/bai-doc`
 * - en: `/en/liturgy`, `/en/liturgy/2026-12-10/morning-prayer`, `/en/liturgy/2026-12-10/readings`
 * - fr: `/fr/liturgie`, `/fr/liturgie/2026-12-10/laudes`, `/fr/liturgie/2026-12-10/lectures`
 * - la: `/la/liturgia`, `/la/liturgia/2026-12-10/laudes`, `/la/liturgia/2026-12-10/lectiones`
 */
export function buildLiturgyPath(options?: {
  dateISO?: string | null;
  subModule?: LiturgySubModule;
  hour?: LiturgicalHourType | null;
  missalSaintSlug?: string | null;
  lang?: string | null;
}): string {
  const lang = options?.lang;
  const dictLang = resolveDictLang(lang);
  const root = rootSegmentForLang('LITURGY', lang);
  const subDict = LITURGY_SUBMODULE_SLUGS_BY_LANG[dictLang];

  const dateISO =
    options?.dateISO && isValidLocalDateISO(options.dateISO) ? options.dateISO : null;
  const subModule = options?.subModule ?? 'HOURS';

  let base = `/${root}`;
  if (subModule === 'MISSAL') {
    const saintSlug = options?.missalSaintSlug ? toSlug(options.missalSaintSlug) : '';
    base = saintSlug ? `/${root}/${subDict.MISSAL}/${saintSlug}` : `/${root}/${subDict.MISSAL}`;
  } else if (subModule === 'MASS') {
    base = dateISO ? `/${root}/${dateISO}/${subDict.MASS}` : `/${root}/${subDict.MASS}`;
  } else if (subModule === 'BOOKMARKS') {
    base = dateISO
      ? `/${root}/${dateISO}/${subDict.BOOKMARKS}`
      : `/${root}/${subDict.BOOKMARKS}`;
  } else if (dateISO && options?.hour) {
    base = `/${root}/${dateISO}/${hourTypeToSlug(options.hour, lang)}`;
  } else if (dateISO) {
    base = `/${root}/${dateISO}`;
  } else if (options?.hour) {
    base = `/${root}/${hourTypeToSlug(options.hour, lang)}`;
  }

  return localizeAppPath(base, lang);
}

/**
 * Computes the canonical live Liturgy URL (`/:lang/phung-vu/YYYY-MM-DD/:hourSlug`)
 * for the current real-time instant in the user's liturgical timezone (default `Asia/Ho_Chi_Minh`).
 */
export function resolveCanonicalLiveLiturgyPath(options?: {
  now?: Date;
  timezone?: string;
  lang?: string | null;
  hourOverride?: LiturgicalHourType | null;
}): string {
  const tz = options?.timezone || DEFAULT_LITURGICAL_TIMEZONE;
  const snap = getLocalClockSnapshot(options?.now ?? new Date(), tz);
  return buildLiturgyPath({
    dateISO: snap.localDateISO,
    subModule: 'HOURS',
    hour: options?.hourOverride ?? snap.detectedHour,
    lang: options?.lang,
  });
}

/**
 * Builds canonical localized nested paths for Heritage:
 * - vi: `/di-san`, `/di-san/thanh-vinh-son-phaolo`, `/di-san/thu-vien`
 * - en: `/en/heritage`, `/en/heritage/st-vincent-de-paul`, `/en/heritage/library`
 * - fr: `/fr/heritage`, `/fr/heritage/saint-vincent-de-paul`, `/fr/heritage/bibliotheque`
 * - es: `/es/patrimonio`, `/es/patrimonio/san-vincent-de-paul`, `/es/patrimonio/biblioteca`
 * - la: `/la/hereditas`, `/la/hereditas/sanctus-vincent-de-paul`, `/la/hereditas/bibliotheca`
 */
export function buildHeritagePath(options?: {
  subTab?: HeritageSubTab;
  saintSlug?: string | null;
  lang?: string | null;
}): string {
  const lang = options?.lang;
  const root = rootSegmentForLang('HERITAGE', lang);
  const subTab = options?.subTab ?? 'SAINTS';
  let base = `/${root}`;
  if (subTab !== 'SAINTS') {
    const slug = heritageSubTabToSlug(subTab, lang);
    base = slug ? `/${root}/${slug}` : `/${root}`;
  } else {
    const saintSlug = options?.saintSlug ? toSlug(options.saintSlug) : '';
    base = saintSlug ? `/${root}/${saintSlug}` : `/${root}`;
  }
  return localizeAppPath(base, lang);
}

/**
 * Builds canonical localized nested paths for Prayers:
 * - vi: `/kinh-nguyen`, `/kinh-nguyen/tuan-cuu-nhat/tuan-cuu-nhat-anh-phep-la`
 * - en: `/en/prayers`, `/en/prayers/miraculous-medal-novena/...`
 * - fr: `/fr/prieres`, `/fr/prieres/neuvaine/...`
 * - es: `/es/oraciones`, `/es/oraciones/novena/...`
 * - la: `/la/preces`, `/la/preces/novena/...`
 */
export function buildPrayersPath(options?: {
  category?: PrayerCategory | 'ALL' | null;
  prayerSlug?: string | null;
  lang?: string | null;
  prayerCategories?: readonly PrayerCategoryRecord[];
}): string {
  const lang = options?.lang;
  const root = rootSegmentForLang('PRAYERS', lang);
  const category =
    options?.category && options.category !== 'ALL' ? options.category : null;
  const prayerSlug = options?.prayerSlug ? toSlug(options.prayerSlug) : '';

  let base = `/${root}`;
  if (category && prayerSlug) {
    base = `/${root}/${prayerCategoryToSlug(category, lang, options?.prayerCategories)}/${prayerSlug}`;
  } else if (category) {
    base = `/${root}/${prayerCategoryToSlug(category, lang, options?.prayerCategories)}`;
  } else if (prayerSlug) {
    base = `/${root}/${prayerSlug}`;
  }
  return localizeAppPath(base, lang);
}

export function buildAdminPath(
  tab?: AdminTabId | null,
  lang?: string | null
): string {
  const root = rootSegmentForLang('ADMIN', lang);
  const base = tab ? `/${root}/${adminTabToSlug(tab, lang)}` : `/${root}`;
  return localizeAppPath(base, lang);
}

/**
 * Bi-directionally translates ANY app pathname into the canonical URL for `targetLang`:
 * - Translates language prefix (`/` vs `/en`, `/fr`, `/es`, `/it`, `/la`, ...)
 * - Translates root section slug (`di-san` <-> `heritage` <-> `patrimonio` <-> `hereditas`)
 * - Translates sub-module / hour / sub-tab / category slugs (`kinh-sang` <-> `morning-prayer` <-> `laudes`)
 * - Resolves Saint & Prayer items via internal ID and re-emits their localized detail slug
 *   (e.g. `/di-san/thanh-vinh-son-phaolo` <-> `/en/heritage/st-vincent-de-paul` <-> `/fr/heritage/saint-vincent-de-paul`)
 */
export function translateAppPathname(options: {
  pathname: string;
  targetLang: string;
  saints?: readonly SaintProfile[];
  prayers?: readonly VincentianPrayerItem[];
  prayerCategories?: readonly PrayerCategoryRecord[];
  extraLangs?: string[];
}): string {
  const { pathname, targetLang, saints, prayers, prayerCategories, extraLangs } = options;
  const extracted = extractLangFromPathname(pathname, extraLangs);
  const strippedNorm = extracted.strippedPathname.toLowerCase().replace(/\/+$/, '') || '/';

  // 1. Bare homepage (`/` or `/en` or `/fr`) -> clean target home (`/` or `/en` ...)
  if (strippedNorm === '/') {
    return buildHomePath(targetLang);
  }

  // 2. Discreet login path
  if (strippedNorm === '/login' || strippedNorm === '/admin-login') {
    return localizeAppPath(strippedNorm, targetLang, extraLangs);
  }

  // 3. Unknown route -> target home
  if (!isKnownAppPathname(pathname, extraLangs)) {
    return buildHomePath(targetLang);
  }

  const parsed = parseAppPathname(pathname, extraLangs, prayerCategories);

  if (parsed.main === 'LITURGY') {
    let nextMissalSlug = parsed.missalSaintSlug ?? null;
    if (parsed.subModule === 'MISSAL' && parsed.missalSaintSlug && saints) {
      const matchedSaint = findSaintBySlug(saints, parsed.missalSaintSlug);
      if (matchedSaint) {
        nextMissalSlug = getSaintRouteSlug(matchedSaint, targetLang);
      }
    }
    return buildLiturgyPath({
      dateISO: parsed.dateISO,
      subModule: parsed.subModule,
      hour: parsed.hour,
      missalSaintSlug: nextMissalSlug,
      lang: targetLang,
    });
  }

  if (parsed.main === 'HERITAGE') {
    if (parsed.subTab === 'SAINTS' && parsed.saintSlug) {
      const matchedSaint = saints ? findSaintBySlug(saints, parsed.saintSlug) : undefined;
      const nextSlug = matchedSaint
        ? getSaintRouteSlug(matchedSaint, targetLang)
        : parsed.saintSlug;
      return buildHeritagePath({
        subTab: 'SAINTS',
        saintSlug: nextSlug,
        lang: targetLang,
      });
    }
    return buildHeritagePath({
      subTab: parsed.subTab,
      lang: targetLang,
    });
  }

  if (parsed.main === 'PRAYERS') {
    let nextPrayerSlug = parsed.prayerSlug;
    let nextCategory = parsed.category;
    if (parsed.prayerSlug && prayers) {
      const matchedPrayer = findPrayerBySlug(prayers, parsed.prayerSlug);
      if (matchedPrayer) {
        nextPrayerSlug = getPrayerRouteSlug(matchedPrayer, targetLang);
        if (!nextCategory) {
          const resolvedCat = resolvePrayerCategoryId(matchedPrayer, prayerCategories);
          if (resolvedCat) {
            nextCategory = resolvedCat;
          }
        }
      }
    }
    return buildPrayersPath({
      category: nextCategory,
      prayerSlug: nextPrayerSlug,
      lang: targetLang,
      prayerCategories,
    });
  }

  // ADMIN
  return buildAdminPath(parsed.adminTab, targetLang);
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
 * listing pages (`/di-san`, `/en/heritage`, `/en/prayers`, `/phung-vu`, category lists).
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
 * Resolves the initial boot route, language, and any canonical URL replacement.
 */
export function resolveInitialBootRoute(options: {
  pathname: string;
  search: string;
  navigationType: BrowserNavigationType;
  saints?: readonly SaintProfile[];
  prayers?: readonly VincentianPrayerItem[];
  prayerCategories?: readonly PrayerCategoryRecord[];
  extraLangs?: string[];
}): InitialBootRouteResolution {
  const { pathname, search, navigationType, saints, prayers, prayerCategories, extraLangs } = options;
  const extracted = extractLangFromPathname(pathname, extraLangs);
  const params = new URLSearchParams(search || '');
  const queryLangRaw = params.get('lang')?.trim().toLowerCase() || null;
  const queryLang =
    queryLangRaw && isRouteLangSegment(queryLangRaw, extraLangs)
      ? queryLangRaw
      : null;

  const effectiveLang = normalizeRouteLang(extracted.lang ?? queryLang ?? DEFAULT_ROUTE_LANG);
  const effectiveLangTag = effectiveLang === DEFAULT_ROUTE_LANG ? null : effectiveLang;
  const parsed = parseAppPathname(pathname, extraLangs, prayerCategories);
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
  //    (keep clean bare home `/` / `/en` and clean liturgy root `/phung-vu` / `/en/liturgy` untouched)
  const isAtBareHome = strippedNorm === '/';
  const isAtCleanLiturgyRoot =
    parsed.main === 'LITURGY' &&
    parsed.subModule === 'HOURS' &&
    !parsed.dateISO &&
    !parsed.hour &&
    !parsed.missalSaintSlug;
  if (
    navigationType === 'reload' &&
    !isAtBareHome &&
    !isAtCleanLiturgyRoot &&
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
  //    normalizing redundant `/vi/...`, legacy `?lang=en`, or cross-language slugs cleanly
  const canonicalPath = translateAppPathname({
    pathname,
    targetLang: effectiveLang,
    saints,
    prayers,
    prayerCategories,
    extraLangs,
  });
  const cleanedSearch = stripLangQueryParam(search);
  const desired = `${canonicalPath}${cleanedSearch}`;
  const current = `${pathname || '/'}${search || ''}`;
  return {
    parsed: { ...parsed, lang: effectiveLangTag },
    effectiveLang,
    shouldReplaceUrl: desired !== current ? desired : null,
    redirectedFromReload: false,
    isUnknownRoute: false,
  };
}

export interface LiturgyPopStateResolution {
  useSimulation: boolean;
  dateISO: string;
  subModule: LiturgySubModule;
  hour: LiturgicalHourType | null;
  missalSaintSlug: string | null;
  shouldResetToLiveDefault: boolean;
}

/**
 * Resolves the Liturgy workspace state for a browser `popstate` (Back / Forward) navigation
 * without mutating the browser URL. When returning to a clean home/liturgy root (`/`,
 * `/phung-vu`, `/en`, `/en/liturgy`), clears simulated date and manual hour override so
 * real-time today + current liturgical hour are restored.
 */
export function resolveLiturgyPopState(options: {
  parsed: Extract<ParsedAppRoute, { main: 'LITURGY' }>;
  todayDateISO: string;
}): LiturgyPopStateResolution {
  const { parsed, todayDateISO } = options;
  const useSimulation = Boolean(parsed.dateISO && parsed.dateISO !== todayDateISO);
  const shouldResetToLiveDefault =
    !useSimulation && parsed.subModule === 'HOURS' && parsed.hour === null;
  return {
    useSimulation,
    dateISO: useSimulation && parsed.dateISO ? parsed.dateISO : todayDateISO,
    subModule: parsed.subModule,
    hour: parsed.hour,
    missalSaintSlug: parsed.missalSaintSlug ?? null,
    shouldResetToLiveDefault,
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
