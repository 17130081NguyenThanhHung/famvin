import { isValidLocalDateISO } from '../engine/timezone-clock';
import { toSlug } from '../lib/slug';
import type { AdminTabId } from './admin-auth';
import type { PrayerCategory } from '../types/heritage';
import type { LiturgicalHourType } from '../types/liturgy';

export type MainRoute = 'LITURGY' | 'HERITAGE' | 'PRAYERS' | 'ADMIN';
export type LiturgySubModule = 'HOURS' | 'MASS' | 'BOOKMARKS';
export type HeritageSubTab = 'LIBRARY' | 'SAINTS' | 'SUPERIORS' | 'PROVINCES';

export type ParsedAppRoute =
  | {
      main: 'LITURGY';
      subModule: LiturgySubModule;
      dateISO: string | null;
      hour: LiturgicalHourType | null;
    }
  | {
      main: 'HERITAGE';
      subTab: HeritageSubTab;
      saintSlug: string | null;
    }
  | {
      main: 'PRAYERS';
      category: PrayerCategory | null;
      prayerSlug: string | null;
    }
  | {
      main: 'ADMIN';
      adminTab: AdminTabId | null;
    };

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
 * Parses a browser pathname into a strongly-typed multi-level route descriptor.
 */
export function parseAppPathname(pathname: string): ParsedAppRoute {
  const segments = splitPathSegments(pathname);
  if (segments.length === 0) {
    return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null };
  }

  const root = toSlug(segments[0]);

  if (root === 'phung-vu' || root === 'liturgy') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    if (!seg1) {
      return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null };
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
          };
        }
      }
      return { main: 'LITURGY', subModule: 'HOURS', dateISO: seg1, hour: null };
    }

    // Shorthand: /phung-vu/kinh-sang or /phung-vu/bai-doc
    const directTail = parseLiturgyTailSegment(seg1);
    if (directTail) {
      return {
        main: 'LITURGY',
        subModule: directTail.subModule,
        dateISO: null,
        hour: directTail.hour,
      };
    }

    return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null };
  }

  if (root === 'di-san' || root === 'heritage') {
    const seg1 = segments[1];
    if (!seg1) {
      return { main: 'HERITAGE', subTab: 'SAINTS', saintSlug: null };
    }
    const normSeg1 = toSlug(seg1);
    const matchedSubTab = SLUG_TO_HERITAGE_SUBTAB[normSeg1];
    if (matchedSubTab) {
      return { main: 'HERITAGE', subTab: matchedSubTab, saintSlug: null };
    }
    return { main: 'HERITAGE', subTab: 'SAINTS', saintSlug: normSeg1 };
  }

  if (root === 'kinh-nguyen' || root === 'prayers') {
    const seg1 = segments[1];
    const seg2 = segments[2];
    if (!seg1) {
      return { main: 'PRAYERS', category: null, prayerSlug: null };
    }

    const matchedCategory = slugToPrayerCategory(seg1);
    if (matchedCategory) {
      return {
        main: 'PRAYERS',
        category: matchedCategory,
        prayerSlug: seg2 ? toSlug(seg2) : null,
      };
    }

    // Direct /kinh-nguyen/:prayerSlug
    return {
      main: 'PRAYERS',
      category: null,
      prayerSlug: toSlug(seg1),
    };
  }

  if (root === 'admin') {
    const seg1 = segments[1];
    return {
      main: 'ADMIN',
      adminTab: seg1 ? slugToAdminTab(seg1) : null,
    };
  }

  return { main: 'LITURGY', subModule: 'HOURS', dateISO: null, hour: null };
}

/**
 * Builds canonical nested paths for each of the 4 main workspaces.
 */
export function buildLiturgyPath(options?: {
  dateISO?: string | null;
  subModule?: LiturgySubModule;
  hour?: LiturgicalHourType | null;
}): string {
  const dateISO =
    options?.dateISO && isValidLocalDateISO(options.dateISO) ? options.dateISO : null;
  const subModule = options?.subModule ?? 'HOURS';

  if (subModule === 'MASS') {
    return dateISO ? `/phung-vu/${dateISO}/bai-doc` : '/phung-vu/bai-doc';
  }
  if (subModule === 'BOOKMARKS') {
    return dateISO ? `/phung-vu/${dateISO}/da-luu` : '/phung-vu/da-luu';
  }
  if (dateISO && options?.hour) {
    return `/phung-vu/${dateISO}/${hourTypeToSlug(options.hour)}`;
  }
  if (dateISO) {
    return `/phung-vu/${dateISO}`;
  }
  if (options?.hour) {
    return `/phung-vu/${hourTypeToSlug(options.hour)}`;
  }
  return '/phung-vu';
}

export function buildHeritagePath(options?: {
  subTab?: HeritageSubTab;
  saintSlug?: string | null;
}): string {
  const subTab = options?.subTab ?? 'SAINTS';
  if (subTab !== 'SAINTS') {
    const slug = HERITAGE_SUBTAB_TO_SLUG[subTab];
    return slug ? `/di-san/${slug}` : '/di-san';
  }
  const saintSlug = options?.saintSlug ? toSlug(options.saintSlug) : '';
  return saintSlug ? `/di-san/${saintSlug}` : '/di-san';
}

export function buildPrayersPath(options?: {
  category?: PrayerCategory | 'ALL' | null;
  prayerSlug?: string | null;
}): string {
  const category =
    options?.category && options.category !== 'ALL' ? options.category : null;
  const prayerSlug = options?.prayerSlug ? toSlug(options.prayerSlug) : '';

  if (category && prayerSlug) {
    return `/kinh-nguyen/${prayerCategoryToSlug(category)}/${prayerSlug}`;
  }
  if (category) {
    return `/kinh-nguyen/${prayerCategoryToSlug(category)}`;
  }
  if (prayerSlug) {
    return `/kinh-nguyen/${prayerSlug}`;
  }
  return '/kinh-nguyen';
}

export function buildAdminPath(tab?: AdminTabId | null): string {
  if (!tab) return '/admin';
  return `/admin/${adminTabToSlug(tab)}`;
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
