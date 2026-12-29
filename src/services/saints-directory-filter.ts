import type { BranchOverrideRecord, CelebrationRecord } from '../types/liturgy';
import type { SaintProfile } from '../types/heritage';
import { richHtmlToPlainText } from '../lib/rich-text-sanitizer';
import { uiLabel, type SupportedLang } from '../lib/i18n';
import {
  compareSaintsByCalendarDate,
  normalizeViKeyword,
  parseFeastDateParts,
  tokenizeKeywordQuery,
} from './admin-advanced-filter';

export type SaintDirectoryBranchFilter = 'ALL' | 'CM' | 'DC';
export type SaintDirectoryRankFilter = 'ALL' | 'SOLEMNITY' | 'FEAST' | 'MEMORIAL';
export type EffectiveLiturgicalRank = 'SOLEMNITY' | 'FEAST' | 'MEMORIAL';

export interface EffectiveSaintRankOptions {
  /** Active branch filter selected in the directory ('ALL' | 'CM' | 'DC') */
  branchFilter?: SaintDirectoryBranchFilter;
  /** User's active liturgical branch from StudioContext ('CM' | 'DC' | ...) */
  activeBranchCode?: string;
  /** Optional CMS celebrations list for resolving proper feast ranks */
  celebrations?: readonly CelebrationRecord[];
  /** Optional CMS branch overrides list */
  overrides?: readonly BranchOverrideRecord[];
}

export interface SaintDirectoryFilterOptions {
  query?: string;
  branch?: SaintDirectoryBranchFilter;
  rank?: SaintDirectoryRankFilter;
  activeBranchCode?: string;
  lang?: string;
  celebrations?: readonly CelebrationRecord[];
  overrides?: readonly BranchOverrideRecord[];
}

export interface SaintDirectoryEntry {
  saint: SaintProfile;
  feastMonth: number | null;
  feastDay: number | null;
  effectiveRank: EffectiveLiturgicalRank;
}

export interface SaintDirectoryMonthGroup {
  /** 1..12 for dated saints, or null for undated profiles placed at the end */
  month: number | null;
  heading: string;
  entries: SaintDirectoryEntry[];
}

export interface SaintDirectoryResult {
  entries: SaintDirectoryEntry[];
  groups: SaintDirectoryMonthGroup[];
  totalCount: number;
  filteredCount: number;
}

const MONTH_HEADINGS_BY_LANG: Record<SupportedLang, readonly string[]> = {
  vi: [
    'Tháng 1',
    'Tháng 2',
    'Tháng 3',
    'Tháng 4',
    'Tháng 5',
    'Tháng 6',
    'Tháng 7',
    'Tháng 8',
    'Tháng 9',
    'Tháng 10',
    'Tháng 11',
    'Tháng 12',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  fr: [
    'Janvier',
    'Février',
    'Mars',
    'Avril',
    'Mai',
    'Juin',
    'Juillet',
    'Août',
    'Septembre',
    'Octobre',
    'Novembre',
    'Décembre',
  ],
  es: [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ],
  it: [
    'Gennaio',
    'Febbraio',
    'Marzo',
    'Aprile',
    'Maggio',
    'Giugno',
    'Luglio',
    'Agosto',
    'Settembre',
    'Ottobre',
    'Novembre',
    'Dicembre',
  ],
};

const SHORT_MONTH_LABELS_BY_LANG: Record<SupportedLang, readonly string[]> = {
  vi: ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'],
  es: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  it: ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'],
};

function normalizeSupportedLang(lang?: string): SupportedLang {
  switch (lang) {
    case 'vi':
    case 'en':
    case 'fr':
    case 'es':
    case 'it':
      return lang;
    default:
      return 'vi';
  }
}

/**
 * Normalizes Vietnamese & Latin text (including đ/Đ) for diacritic-insensitive search.
 */
export function normalizeSaintSearchText(raw: string | undefined | null): string {
  return normalizeViKeyword(raw);
}

/**
 * Maps any liturgical rank code (e.g. SOLEMNITY_PROPER, FEAST, MEMORIAL_OBLIGATORY)
 * into one of the 3 directory rank buckets: SOLEMNITY | FEAST | MEMORIAL.
 */
export function mapRankCodeToEffectiveRank(
  rankCode: string | undefined | null
): EffectiveLiturgicalRank {
  const code = (rankCode ?? '').trim().toUpperCase();
  if (code.includes('SOLEMNITY')) return 'SOLEMNITY';
  if (code.includes('FEAST')) return 'FEAST';
  return 'MEMORIAL';
}

function isStVincentFounderFeast(saint: SaintProfile): boolean {
  const parts = parseFeastDateParts(saint);
  return (
    (parts?.month === 9 && parts?.day === 27) ||
    saint.id === 'saint-vincent-de-paul' ||
    saint.slug === 'st-vincent-de-paul' ||
    saint.celebrationSlug === 'st-vincent-de-paul'
  );
}

function isStLouiseFounderFeast(saint: SaintProfile): boolean {
  const parts = parseFeastDateParts(saint);
  return (
    (parts?.month === 5 && parts?.day === 9) ||
    saint.id === 'saint-louise-de-marillac' ||
    saint.slug === 'st-louise-de-marillac' ||
    saint.celebrationSlug === 'st-louise-de-marillac'
  );
}

function findMatchingCelebrationForSaint(
  saint: SaintProfile,
  celebrations?: readonly CelebrationRecord[]
): CelebrationRecord | undefined {
  if (!celebrations || celebrations.length === 0) return undefined;

  if (saint.celebrationSlug) {
    const bySlug = celebrations.find((cel) => cel.slug === saint.celebrationSlug);
    if (bySlug) return bySlug;
  }

  const byOwnSlug = celebrations.find((cel) => cel.slug === saint.slug);
  if (byOwnSlug) return byOwnSlug;

  const parts = parseFeastDateParts(saint);
  if (parts) {
    const byLinkedAndDate = celebrations.find(
      (cel) =>
        cel.linkedSaintIds?.includes(saint.id) &&
        cel.fixedMonth === parts.month &&
        cel.fixedDay === parts.day
    );
    if (byLinkedAndDate) return byLinkedAndDate;
  }

  return undefined;
}

/**
 * Resolves the effective liturgical rank of a Saint/Blessed profile,
 * accounting for Vincentian Founder elevation rules:
 * - CM elevates St. Vincent de Paul (27/09) to SOLEMNITY
 * - DC elevates St. Louise de Marillac (09/05) to SOLEMNITY
 * Also honors explicit CMS branch overrides, saint.liturgicalRankCode, and linked celebration baseRankCode.
 */
export function resolveEffectiveSaintRank(
  saint: SaintProfile,
  options: EffectiveSaintRankOptions = {}
): EffectiveLiturgicalRank {
  const effectiveBranch =
    options.branchFilter === 'CM' || options.branchFilter === 'DC'
      ? options.branchFilter
      : options.activeBranchCode === 'CM' || options.activeBranchCode === 'DC'
        ? options.activeBranchCode
        : undefined;

  // 1. Canonical Founder elevation rules for CM (27/09) and DC (09/05)
  if (effectiveBranch === 'CM' && isStVincentFounderFeast(saint)) {
    return 'SOLEMNITY';
  }
  if (effectiveBranch === 'DC' && isStLouiseFounderFeast(saint)) {
    return 'SOLEMNITY';
  }

  // 2. Explicit CMS branch overrides (if celebrations & overrides are provided)
  const matchedCelebration = findMatchingCelebrationForSaint(saint, options.celebrations);
  if (matchedCelebration && effectiveBranch && options.overrides && options.overrides.length > 0) {
    const exactOverride = options.overrides.find(
      (ov) =>
        ov.celebrationId === matchedCelebration.id &&
        ov.branchCode === effectiveBranch &&
        !ov.isSuppressed
    );
    if (exactOverride?.overrideRankCode) {
      return mapRankCodeToEffectiveRank(exactOverride.overrideRankCode);
    }
  }

  // 3. Explicit liturgicalRankCode stored on the saint record
  if (saint.liturgicalRankCode && saint.liturgicalRankCode.trim().length > 0) {
    return mapRankCodeToEffectiveRank(saint.liturgicalRankCode);
  }

  // 4. Linked celebration base rank (e.g., FEAST or SOLEMNITY_GENERAL)
  if (matchedCelebration?.baseRankCode) {
    return mapRankCodeToEffectiveRank(matchedCelebration.baseRankCode);
  }

  return 'MEMORIAL';
}

/**
 * Formats a localized month group heading across all 5 languages (vi | en | fr | es | it).
 */
export function formatSaintMonthHeading(month: number | null, lang: string = 'vi'): string {
  if (month === null || !Number.isInteger(month) || month < 1 || month > 12) {
    return uiLabel(lang, 'saintsUndatedFeasts');
  }
  const safeLang = normalizeSupportedLang(lang);
  return MONTH_HEADINGS_BY_LANG[safeLang][month - 1];
}

/**
 * Formats a compact month label for the left date tile (e.g. "Th9", "Sep", "Sept").
 */
export function formatSaintShortMonthLabel(month: number | null, lang: string = 'vi'): string {
  if (month === null || !Number.isInteger(month) || month < 1 || month > 12) {
    return '--';
  }
  const safeLang = normalizeSupportedLang(lang);
  return SHORT_MONTH_LABELS_BY_LANG[safeLang][month - 1];
}

/**
 * Returns the localized label for an effective liturgical rank bucket.
 */
export function getEffectiveLiturgicalRankLabel(
  rank: EffectiveLiturgicalRank,
  lang: string = 'vi'
): string {
  switch (rank) {
    case 'SOLEMNITY':
      return uiLabel(lang, 'saintsRankSolemnity');
    case 'FEAST':
      return uiLabel(lang, 'saintsRankFeast');
    default:
      return uiLabel(lang, 'saintsRankMemorial');
  }
}

function matchesDateToken(
  token: string,
  parts: { month: number; day: number } | null
): boolean | null {
  const slashMatch = token.match(/^0?(\d{1,2})\/0?(\d{1,2})$/);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    if (!parts) return false;
    // Standard DD/MM (e.g. 27/09, 9/5) + fallback MM/DD when second > 12 (e.g. 09/27)
    if (parts.day === first && parts.month === second) return true;
    if (first <= 12 && second > 12 && parts.month === first && parts.day === second) return true;
    return false;
  }

  const dashMatch = token.match(/^0?(\d{1,2})-0?(\d{1,2})$/);
  if (dashMatch) {
    const first = Number(dashMatch[1]);
    const second = Number(dashMatch[2]);
    if (!parts) return false;
    // Supports ISO MM-DD (e.g. 09-27, 05-09) as well as DD-MM (e.g. 27-09)
    return (
      (parts.month === first && parts.day === second) ||
      (parts.day === first && parts.month === second)
    );
  }

  return null;
}

function buildSaintSearchHaystack(
  saint: SaintProfile,
  parts: { month: number; day: number } | null,
  effectiveRank: EffectiveLiturgicalRank
): string {
  const chunks: string[] = [
    saint.id,
    saint.slug,
    saint.branchCode,
    saint.countryCode,
    effectiveRank,
  ];

  if (saint.slugsByLang) {
    for (const sl of Object.values(saint.slugsByLang)) {
      if (sl) chunks.push(sl);
    }
  }

  for (const tr of Object.values(saint.translations ?? {})) {
    if (!tr) continue;
    if (tr.fullName) chunks.push(tr.fullName);
    if (tr.religiousTitle) chunks.push(tr.religiousTitle);
    if (tr.countryName) chunks.push(tr.countryName);
    if (tr.shortBio) chunks.push(richHtmlToPlainText(tr.shortBio));
    if (tr.famousQuote) chunks.push(tr.famousQuote);
  }

  if (parts) {
    const dd = String(parts.day).padStart(2, '0');
    const mm = String(parts.month).padStart(2, '0');
    chunks.push(
      `${parts.day}/${parts.month}`,
      `${dd}/${mm}`,
      `${parts.day}-${parts.month}`,
      `${dd}-${mm}`,
      `${parts.month}-${parts.day}`,
      `${mm}-${dd}`,
      `thang ${parts.month}`,
      `thang ${mm}`,
      `th${parts.month}`,
      `t${parts.month}`
    );
    for (const langKey of ['vi', 'en', 'fr', 'es', 'it'] as const) {
      chunks.push(MONTH_HEADINGS_BY_LANG[langKey][parts.month - 1]);
      chunks.push(SHORT_MONTH_LABELS_BY_LANG[langKey][parts.month - 1]);
    }
  }

  return normalizeSaintSearchText(chunks.join(' '));
}

function matchesSaintQuery(
  saint: SaintProfile,
  parts: { month: number; day: number } | null,
  effectiveRank: EffectiveLiturgicalRank,
  tokens: readonly string[]
): boolean {
  if (tokens.length === 0) return true;
  let cachedHaystack: string | null = null;

  for (const token of tokens) {
    const dateResult = matchesDateToken(token, parts);
    if (dateResult !== null) {
      if (!dateResult) return false;
      continue;
    }

    if (cachedHaystack === null) {
      cachedHaystack = buildSaintSearchHaystack(saint, parts, effectiveRank);
    }
    if (!cachedHaystack.includes(token)) {
      return false;
    }
  }
  return true;
}

/**
 * Groups an array of directory entries by feast month (1..12), sorted chronologically
 * by day inside each month, with undated profiles grouped at the end (month: null).
 */
export function groupDirectorySaintsByMonth(
  entries: readonly SaintDirectoryEntry[],
  lang: string = 'vi'
): SaintDirectoryMonthGroup[] {
  const sorted = [...entries].sort((a, b) =>
    compareSaintsByCalendarDate(a.saint, b.saint, lang)
  );

  const byMonth = new Map<number | null, SaintDirectoryEntry[]>();
  for (const entry of sorted) {
    const key = entry.feastMonth;
    const bucket = byMonth.get(key);
    if (bucket) {
      bucket.push(entry);
    } else {
      byMonth.set(key, [entry]);
    }
  }

  const groups: SaintDirectoryMonthGroup[] = [];
  for (let m = 1; m <= 12; m += 1) {
    const monthEntries = byMonth.get(m);
    if (monthEntries && monthEntries.length > 0) {
      groups.push({
        month: m,
        heading: formatSaintMonthHeading(m, lang),
        entries: monthEntries,
      });
    }
  }

  const undated = byMonth.get(null);
  if (undated && undated.length > 0) {
    groups.push({
      month: null,
      heading: formatSaintMonthHeading(null, lang),
      entries: undated,
    });
  }

  return groups;
}

/**
 * Pure filter + effective-rank resolution + monthly grouping pipeline for the Heritage Saints Directory.
 */
export function filterAndGroupSaintsDirectory(
  saints: readonly SaintProfile[],
  options: SaintDirectoryFilterOptions = {}
): SaintDirectoryResult {
  const {
    query = '',
    branch = 'ALL',
    rank = 'ALL',
    activeBranchCode,
    lang = 'vi',
    celebrations,
    overrides,
  } = options;

  const tokens = tokenizeKeywordQuery(query);
  const matched: SaintDirectoryEntry[] = [];

  for (const saint of saints) {
    // Tier 1: Community / Branch filter (ALL | CM | DC)
    if (branch !== 'ALL' && (saint.branchCode ?? '').trim().toUpperCase() !== branch) {
      continue;
    }

    const parts = parseFeastDateParts(saint);
    const effectiveRank = resolveEffectiveSaintRank(saint, {
      branchFilter: branch,
      activeBranchCode,
      celebrations,
      overrides,
    });

    // Tier 2: Effective liturgical rank filter (ALL | SOLEMNITY | FEAST | MEMORIAL)
    if (rank !== 'ALL' && effectiveRank !== rank) {
      continue;
    }

    // Search query (Vietnamese diacritic-insensitive + date formats DD/MM & MM-DD)
    if (!matchesSaintQuery(saint, parts, effectiveRank, tokens)) {
      continue;
    }

    matched.push({
      saint,
      feastMonth: parts ? parts.month : null,
      feastDay: parts ? parts.day : null,
      effectiveRank,
    });
  }

  const sortedEntries = [...matched].sort((a, b) =>
    compareSaintsByCalendarDate(a.saint, b.saint, lang)
  );
  const groups = groupDirectorySaintsByMonth(sortedEntries, lang);

  return {
    entries: sortedEntries,
    groups,
    totalCount: saints.length,
    filteredCount: sortedEntries.length,
  };
}
