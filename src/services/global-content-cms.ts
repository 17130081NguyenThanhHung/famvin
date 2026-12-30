import { INITIAL_UI_TRANSLATIONS } from '../data/liturgy-seed';
import {
  BOOK_CATEGORY_NAMES,
  CANONIZATION_RANK_NAMES,
  HOUR_LABELS,
  LITURGICAL_COLOR_NAMES,
  PRAYER_CATEGORY_NAMES,
  UI_LABELS,
  type SupportedLang,
} from '../lib/i18n';
import type {
  BookCategory,
  BuiltInPrayerCategory,
  CanonizationRank,
} from '../types/heritage';
import type { LanguageItem, LiturgicalColor, LiturgicalHourType } from '../types/liturgy';

export type GlobalContentSectionId =
  | 'GENERAL_NAV'
  | 'LITURGY'
  | 'HERITAGE'
  | 'PRAYERS'
  | 'STUDIO_SYSTEM';

export interface GlobalContentSectionMeta {
  id: GlobalContentSectionId;
  labelVi: string;
  labelEn: string;
  descriptionVi: string;
  descriptionEn: string;
  relatedAdminTab?: 'LITURGY_EDITOR' | 'HERITAGE_CRUD' | 'PRAYER_EDITOR';
  relatedCtaVi?: string;
  relatedCtaEn?: string;
}

export const GLOBAL_CONTENT_SECTIONS: GlobalContentSectionMeta[] = [
  {
    id: 'GENERAL_NAV',
    labelVi: 'Chung & Thanh điều hướng',
    labelEn: 'General & Navigation',
    descriptionVi:
      'Tên ứng dụng (Phụng Vụ Vinh Sơn), khẩu hiệu phụ, các tab điều hướng chính, nút chức năng và thông báo ngoại tuyến.',
    descriptionEn:
      'App brand title, motto, main navigation tabs, global action buttons, and offline notices.',
  },
  {
    id: 'LITURGY',
    labelVi: 'Trang Phụng Vụ',
    labelEn: 'Liturgy Workspace',
    descriptionVi:
      'Tên 7–8 Giờ Kinh Phụng Vụ, màu áo lễ, tiêu đề Bài Đọc Thánh Lễ, nguồn nguyên văn Sách Kinh Phụng Vụ và Sách Lễ Vinh Sơn.',
    descriptionEn:
      'Liturgical Hour labels, vestment colors, Mass reading headings, and verbatim source captions.',
    relatedAdminTab: 'LITURGY_EDITOR',
    relatedCtaVi: 'Mở Biên tập Giờ Kinh chi tiết',
    relatedCtaEn: 'Open Liturgy Hour Editor',
  },
  {
    id: 'HERITAGE',
    labelVi: 'Trang Di Sản',
    labelEn: 'Vincentian Heritage',
    descriptionVi:
      'Sổ Bộ Các Thánh Gia Đình Vinh Sơn, Thư viện Sách, 25 Đời Bề Trên Tổng Quyền, Hiện diện Toàn cầu và các bộ lọc tìm kiếm.',
    descriptionEn:
      'Saints catalog, Heritage Library, Superiors General, Global Provinces headings, and filters.',
    relatedAdminTab: 'HERITAGE_CRUD',
    relatedCtaVi: 'Mở Quản trị Hồ sơ Thánh, Sách & Tỉnh dòng',
    relatedCtaEn: 'Open Saints, Books & Provinces CRUD',
  },
  {
    id: 'PRAYERS',
    labelVi: 'Trang Kinh Nguyện',
    labelEn: 'Vincentian Prayers',
    descriptionVi:
      'Tiêu đề, mô tả Kho Kinh Nguyện Gia Đình Vinh Sơn, tên 4 nhóm kinh và nhãn điều hướng đọc kinh trên di động.',
    descriptionEn:
      'Vincentian Prayers banner copy, 4 prayer categories, search labels, and mobile reader controls.',
    relatedAdminTab: 'PRAYER_EDITOR',
    relatedCtaVi: 'Mở Quản trị Nội dung từng Bài Kinh',
    relatedCtaEn: 'Open Prayer Texts Editor',
  },
  {
    id: 'STUDIO_SYSTEM',
    labelVi: 'Bảng Tùy chỉnh & Hệ thống',
    labelEn: 'Theme Studio & System',
    descriptionVi:
      'Nền đọc kinh, bố cục, cỡ chữ, thông báo nhắc giờ kinh, đồng bộ dữ liệu và nhãn quản trị hệ thống.',
    descriptionEn:
      'Reading surfaces, layouts, typography labels, daily reminders, data sync, and admin system notices.',
  },
];

export interface GlobalContentEntry {
  key: string;
  section: GlobalContentSectionId;
  defaultVi: string;
  defaultEn: string;
  multiline: boolean;
}

const GENERAL_NAV_KEYS = new Set([
  'brandTitle',
  'brandMotto',
  'footerSubtitle',
  'footerCreditsLink',
  'navLiturgy',
  'navHeritage',
  'navPrayers',
  'navAdmin',
  'btnStudio',
  'btnBranch',
  'btnToday',
  'installApp',
  'searchPlaceholder',
  'shareButton',
  'shareShared',
  'shareCopied',
  'shareFailed',
  'distractionFreeEnter',
  'distractionFreeExit',
  'distractionFreeHint',
  'tabBookmarks',
  'bookmarkSave',
  'bookmarkSaved',
  'bookmarksHeading',
  'bookmarksSubtitle',
  'bookmarksSearchPlaceholder',
  'bookmarksFilterAll',
  'bookmarksFilterHours',
  'bookmarksFilterMass',
  'bookmarksEmptyTitle',
  'bookmarksEmptyDesc',
  'bookmarksGoHours',
  'bookmarksGoMass',
  'bookmarksNoMatches',
  'bookmarksOpenInLiturgy',
  'bookmarksRemove',
  'bookmarksReadMore',
  'bookmarksReadLess',
  'bookmarksAddNote',
  'bookmarksEditNote',
  'bookmarksNotePlaceholder',
  'bookmarksSaveNote',
  'bookmarksCancel',
  'bookmarksClearAll',
  'bookmarksCountSummary',
  'offlineBanner',
  'offlineDays',
  'pwaGuideTitle',
  'pwaGotIt',
  'close',
  'all',
  'clearFilters',
  'yes',
  'no',
  'branchPrefix',
  'fabQuickControls',
  'fabDecreaseFont',
  'fabIncreaseFont',
  'fabScrollTop',
  'fabFocusShort',
  'fabExitShort',
]);

const LITURGY_EXACT_KEYS = new Set([
  'tabHours',
  'tabMass',
  'psalterWeek',
  'sundayCycle',
  'cycleOdd',
  'cycleEven',
  'firstVespersNotice',
  'simulateDateTime',
  'simulationActive',
  'backToRealTime',
  'inDayHint',
  'lentAlleluiaNote',
  'psalmResponseLabel',
  'psalmPrayerLabel',
  'openKpvBook',
  'openVincentianMissal',
]);

const HERITAGE_EXACT_KEYS = new Set([
  'subLibrary',
  'subSaints',
  'subSuperiors',
  'subProvinces',
]);

export function classifyGlobalContentKey(key: string): GlobalContentSectionId {
  if (GENERAL_NAV_KEYS.has(key)) return 'GENERAL_NAV';

  if (
    key.startsWith('hour.') ||
    key.startsWith('litColor.') ||
    key.startsWith('kpv') ||
    key.startsWith('missal') ||
    key.startsWith('invitatory') ||
    key.startsWith('compline') ||
    LITURGY_EXACT_KEYS.has(key)
  ) {
    return 'LITURGY';
  }

  if (
    key.startsWith('saintRank.') ||
    key.startsWith('bookCat.') ||
    key.startsWith('saints') ||
    key.startsWith('saint') ||
    key.startsWith('lib') ||
    key.startsWith('sup') ||
    key.startsWith('prov') ||
    HERITAGE_EXACT_KEYS.has(key)
  ) {
    return 'HERITAGE';
  }

  if (key.startsWith('prayerCat.') || key.startsWith('prayers')) {
    return 'PRAYERS';
  }

  if (
    key.startsWith('studio') ||
    key.startsWith('theme') ||
    key.startsWith('layout') ||
    key.startsWith('notif') ||
    key.startsWith('syncData') ||
    key.startsWith('admin')
  ) {
    return 'STUDIO_SYSTEM';
  }

  return 'GENERAL_NAV';
}

export function getDefaultGlobalText(key: string, lang: string): string {
  const safeLang = (lang === 'vi' || lang === 'en' || lang === 'fr' || lang === 'es' || lang === 'it'
    ? lang
    : 'en') as SupportedLang;

  if (key.startsWith('hour.')) {
    const id = key.slice('hour.'.length) as LiturgicalHourType;
    const map = HOUR_LABELS[id];
    if (map) return map[safeLang] ?? (lang === 'vi' ? map.vi : map.en);
  }

  if (key.startsWith('prayerCat.')) {
    const id = key.slice('prayerCat.'.length) as BuiltInPrayerCategory;
    const map = PRAYER_CATEGORY_NAMES[id];
    if (map) return map[safeLang] ?? (lang === 'vi' ? map.vi : map.en);
  }

  if (key.startsWith('litColor.')) {
    const id = key.slice('litColor.'.length) as LiturgicalColor;
    const map = LITURGICAL_COLOR_NAMES[id];
    if (map) return map[safeLang] ?? (lang === 'vi' ? map.vi : map.en);
  }

  if (key.startsWith('saintRank.')) {
    const id = key.slice('saintRank.'.length) as CanonizationRank;
    const map = CANONIZATION_RANK_NAMES[id];
    if (map) return map[safeLang] ?? (lang === 'vi' ? map.vi : map.en);
  }

  if (key.startsWith('bookCat.')) {
    const id = key.slice('bookCat.'.length) as BookCategory;
    const map = BOOK_CATEGORY_NAMES[id];
    if (map) return map[safeLang] ?? (lang === 'vi' ? map.vi : map.en);
  }

  const seedMatch = INITIAL_UI_TRANSLATIONS[lang]?.[key];
  if (seedMatch) return seedMatch;

  const uiMatch = UI_LABELS[safeLang]?.[key];
  if (uiMatch) return uiMatch;

  if (lang === 'vi') {
    return INITIAL_UI_TRANSLATIONS.vi?.[key] ?? UI_LABELS.vi?.[key] ?? UI_LABELS.en?.[key] ?? key;
  }
  return INITIAL_UI_TRANSLATIONS.en?.[key] ?? UI_LABELS.en?.[key] ?? UI_LABELS.vi?.[key] ?? key;
}

export function resolveGlobalContentText(
  key: string,
  lang: string,
  overrides: Record<string, Record<string, string>> | undefined | null,
  vars?: Record<string, string | number>
): string {
  const custom = overrides?.[lang]?.[key];
  let value =
    typeof custom === 'string' && custom.trim().length > 0
      ? custom
      : getDefaultGlobalText(key, lang);

  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replace(`{${k}}`, String(v));
    }
  }
  return value;
}

let cachedCatalog: GlobalContentEntry[] | null = null;

export function buildGlobalContentCatalog(): GlobalContentEntry[] {
  if (cachedCatalog) return cachedCatalog;

  const orderedKeys: string[] = [];
  const seen = new Set<string>();
  const addKey = (key: string) => {
    if (!seen.has(key)) {
      seen.add(key);
      orderedKeys.push(key);
    }
  };

  // 1. Core seed keys (brand, nav, liturgy primary tabs, heritage tabs)
  for (const key of Object.keys(INITIAL_UI_TRANSLATIONS.vi ?? {})) {
    addKey(key);
  }

  // 2. Structured Liturgy Hours, Vestment Colors, Prayer Categories, Saint Ranks, Book Categories
  for (const id of Object.keys(HOUR_LABELS)) addKey(`hour.${id}`);
  for (const id of Object.keys(LITURGICAL_COLOR_NAMES)) addKey(`litColor.${id}`);
  for (const id of Object.keys(PRAYER_CATEGORY_NAMES)) addKey(`prayerCat.${id}`);
  for (const id of Object.keys(CANONIZATION_RANK_NAMES)) addKey(`saintRank.${id}`);
  for (const id of Object.keys(BOOK_CATEGORY_NAMES)) addKey(`bookCat.${id}`);

  // 3. Complete UI_LABELS dictionary across all pages
  for (const key of Object.keys(UI_LABELS.vi ?? {})) {
    addKey(key);
  }

  cachedCatalog = orderedKeys.map((key) => {
    const defaultVi = getDefaultGlobalText(key, 'vi');
    const defaultEn = getDefaultGlobalText(key, 'en');
    return {
      key,
      section: classifyGlobalContentKey(key),
      defaultVi,
      defaultEn,
      multiline: defaultVi.length > 68 || defaultEn.length > 68,
    };
  });

  return cachedCatalog;
}

export function isGlobalContentKeyCustomized(
  key: string,
  lang: string,
  overrides: Record<string, Record<string, string>> | undefined | null
): boolean {
  const custom = overrides?.[lang]?.[key];
  if (typeof custom !== 'string' || custom.trim().length === 0) return false;
  return custom !== getDefaultGlobalText(key, lang);
}

export function setGlobalContentValue(
  overrides: Record<string, Record<string, string>>,
  lang: string,
  key: string,
  value: string
): Record<string, Record<string, string>> {
  const currentLangMap = { ...(overrides[lang] ?? {}) };
  const defaultValue = getDefaultGlobalText(key, lang);

  if (value.trim().length === 0 || value === defaultValue) {
    delete currentLangMap[key];
  } else {
    currentLangMap[key] = value;
  }

  return {
    ...overrides,
    [lang]: currentLangMap,
  };
}

export function restoreGlobalContentKeyToDefault(
  overrides: Record<string, Record<string, string>>,
  key: string,
  langs: string[]
): Record<string, Record<string, string>> {
  const next: Record<string, Record<string, string>> = { ...overrides };
  for (const lang of langs) {
    const langMap = next[lang];
    if (!langMap || !(key in langMap)) continue;
    const copy = { ...langMap };
    delete copy[key];
    next[lang] = copy;
  }
  return next;
}

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export interface FilterGlobalContentOptions {
  section: GlobalContentSectionId | 'ALL';
  query: string;
  targetLang: string;
  overrides: Record<string, Record<string, string>>;
  onlyModified?: boolean;
}

export function filterGlobalContentEntries(
  entries: GlobalContentEntry[],
  options: FilterGlobalContentOptions
): GlobalContentEntry[] {
  const normQuery = normalizeSearchText(options.query);
  return entries.filter((entry) => {
    if (options.section !== 'ALL' && entry.section !== options.section) {
      return false;
    }

    const viVal = resolveGlobalContentText(entry.key, 'vi', options.overrides);
    const targetVal = resolveGlobalContentText(entry.key, options.targetLang, options.overrides);

    if (options.onlyModified) {
      const viMod = isGlobalContentKeyCustomized(entry.key, 'vi', options.overrides);
      const targetMod = isGlobalContentKeyCustomized(entry.key, options.targetLang, options.overrides);
      if (!viMod && !targetMod) return false;
    }

    if (!normQuery) return true;

    const haystack = normalizeSearchText(
      [entry.key, entry.defaultVi, entry.defaultEn, viVal, targetVal].join(' ')
    );
    return haystack.includes(normQuery);
  });
}

export function countModifiedEntriesInSection(
  entries: GlobalContentEntry[],
  section: GlobalContentSectionId | 'ALL',
  langs: string[],
  overrides: Record<string, Record<string, string>>
): number {
  let count = 0;
  for (const entry of entries) {
    if (section !== 'ALL' && entry.section !== section) continue;
    if (langs.some((lang) => isGlobalContentKeyCustomized(entry.key, lang, overrides))) {
      count += 1;
    }
  }
  return count;
}

export function exportGlobalContentCsv(
  entries: GlobalContentEntry[],
  languages: LanguageItem[],
  overrides: Record<string, Record<string, string>>
): string {
  const header = ['section', 'key', ...languages.map((l) => l.code)];
  const rows = [header];
  for (const entry of entries) {
    rows.push([
      entry.section,
      entry.key,
      ...languages.map((l) => resolveGlobalContentText(entry.key, l.code, overrides)),
    ]);
  }
  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
