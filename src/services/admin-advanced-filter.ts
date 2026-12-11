import type {
  CelebrationRecord,
  HourSlotOverridesBundle,
  LiturgicalHourType,
  LiturgicalSlotId,
} from '../types/liturgy';
import type {
  CanonizationRank,
  GlobalProvinceItem,
  LibraryBook,
  PrayerCategory,
  PrayerCategoryRecord,
  SaintProfile,
  SuperiorGeneralProfile,
  VincentianPrayerItem,
} from '../types/heritage';
import {
  UNCATEGORIZED_PRAYER_CATEGORY_ID,
  getDynamicPrayerCategoryLabel,
  resolvePrayerCategoryId,
} from './prayer-categories';
import { richHtmlToPlainText } from '../lib/rich-text-sanitizer';
import {
  isGenericOrMissingSaintBio,
  isSaintMissingPortrait,
} from './saints-enrichment';
import {
  resolveCelebrationDateISOForYear,
  matchesAdminSeasonWeekFilter,
  type AdminSeasonFilterValue,
  type AdminWeekFilterValue,
} from './admin-liturgy-filter';
import {
  getSlotDisplayLabel,
  makeFeastLayerKey,
  makeVincentianLayerKey,
  type LiturgicalSlotDefinition,
  type ResolvedSlotEntry,
} from './liturgical-slot-inheritance';
import { formatRomanNumeral } from './superiors-profile';

/**
 * Normalizes Vietnamese and Latin text for diacritic-insensitive, case-insensitive search.
 * Handles Vietnamese đ/Đ explicitly because NFD decomposition does not strip the stroke from đ.
 */
export function normalizeViKeyword(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[“”"'`’‘]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a search query into normalized tokens.
 * Supports quoted multi-word phrases (e.g. `"duc me" 08/12`) as single tokens.
 */
export function tokenizeKeywordQuery(rawQuery: string | undefined | null): string[] {
  if (!rawQuery || !rawQuery.trim()) return [];
  const tokens: string[] = [];
  const regex = /"([^"]+)"|'([^']+)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawQuery)) !== null) {
    const piece = match[1] ?? match[2] ?? match[3] ?? '';
    const norm = normalizeViKeyword(piece);
    if (norm) tokens.push(norm);
  }
  return tokens;
}

/**
 * Expands a single date token like `8/12` or `08/12` or `8-12` into equivalent variants
 * so searching `8/12` matches `08/12` and vice versa.
 */
function expandTokenVariants(token: string): string[] {
  const dateMatch = token.match(/^0?(\d{1,2})[/-]0?(\d{1,2})$/);
  if (dateMatch) {
    const d = Number(dateMatch[1]);
    const m = Number(dateMatch[2]);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      const dd = String(d).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      return Array.from(
        new Set([`${d}/${m}`, `${dd}/${mm}`, `${d}/${mm}`, `${dd}/${m}`, `${dd}-${mm}`])
      );
    }
  }
  const monthShort = token.match(/^t0?(\d{1,2})$/);
  if (monthShort) {
    const m = Number(monthShort[1]);
    if (m >= 1 && m <= 12) {
      return [token, `thang ${m}`, `/${String(m).padStart(2, '0')}`];
    }
  }
  return [token];
}

function tokenMatchesText(normalizedText: string, token: string): boolean {
  const variants = expandTokenVariants(token);
  return variants.some((v) => normalizedText.includes(v));
}

export function matchesKeywordTokens(
  normalizedHaystack: string,
  tokens: readonly string[]
): boolean {
  if (tokens.length === 0) return true;
  return tokens.every((tok) => tokenMatchesText(normalizedHaystack, tok));
}

export interface WeightedField {
  text: string;
  weight: number;
}

/**
 * Computes a weighted relevance score across multiple fields.
 * Returns 0 if any token fails to match the combined text; otherwise returns > 0.
 */
export function scoreKeywordFields(
  fields: readonly WeightedField[],
  tokens: readonly string[]
): number {
  if (tokens.length === 0) return 1;
  const normalizedFields = fields
    .map((f) => ({ norm: normalizeViKeyword(f.text), weight: f.weight }))
    .filter((f) => f.norm.length > 0);
  if (normalizedFields.length === 0) return 0;

  const combined = normalizedFields.map((f) => f.norm).join(' ');
  if (!matchesKeywordTokens(combined, tokens)) return 0;

  let score = 1;
  for (const tok of tokens) {
    for (const field of normalizedFields) {
      if (tokenMatchesText(field.norm, tok)) {
        score += field.weight;
        if (field.norm.startsWith(tok)) {
          score += field.weight * 0.5;
        }
      }
    }
  }
  return score;
}

/**
 * Extracts a short, clean plain-text excerpt around the first matching token inside rich or plain text.
 */
export function extractKeywordExcerpt(
  rawText: string | undefined | null,
  rawQuery: string,
  maxLength = 110
): string | null {
  const tokens = tokenizeKeywordQuery(rawQuery);
  if (tokens.length === 0 || !rawText) return null;
  const plain = richHtmlToPlainText(rawText).replace(/\s+/g, ' ').trim();
  if (!plain) return null;

  const normPlain = normalizeViKeyword(plain);
  let bestIdx = -1;
  for (const tok of tokens) {
    for (const variant of expandTokenVariants(tok)) {
      const idx = normPlain.indexOf(variant);
      if (idx !== -1 && (bestIdx === -1 || idx < bestIdx)) {
        bestIdx = idx;
      }
    }
  }
  if (bestIdx === -1) return null;

  // Map normalized index approximately onto original string (same length for NFD-stripped single-codepoint chars)
  const approxStart = Math.max(0, bestIdx - 28);
  const start =
    approxStart > 0
      ? (() => {
          const sp = plain.indexOf(' ', approxStart);
          return sp !== -1 && sp < bestIdx ? sp + 1 : approxStart;
        })()
      : 0;
  const end = Math.min(plain.length, start + maxLength);
  let slice = plain.slice(start, end).trim();
  if (start > 0) slice = `…${slice}`;
  if (end < plain.length) slice = `${slice}…`;
  return slice;
}

// ---------------------------------------------------------------------------
// 1. HERITAGE: SAINTS & BLESSEDS (CALENDAR-YEAR SORTING & FILTERING)
// ---------------------------------------------------------------------------

export const CANONIZATION_RANK_SORT_WEIGHT: Record<CanonizationRank, number> = {
  SAINT: 0,
  BLESSED: 1,
  VENERABLE: 2,
  SERVANT_OF_GOD: 3,
};

export type SaintSortMode = 'FEAST_DATE' | 'RANK' | 'NAME_ASC';
export type AdminSaintSortMode = SaintSortMode | 'NEEDS_ATTENTION';

export type AdminSaintExtendedQualityFilter =
  | 'ALL'
  | 'COMPLETE'
  | 'MISSING_PORTRAIT'
  | 'MISSING_BIO';

export interface AdminSaintFilterOptions {
  query?: string;
  qualityFilter?: AdminSaintExtendedQualityFilter;
  branch?: string;
  rank?: string;
  feastMonth?: number | 'ALL';
  sortBy?: AdminSaintSortMode;
  lang?: string;
}

export interface HeritageSaintFilterOptions {
  query?: string;
  rank?: string;
  branch?: string;
  country?: string;
  month?: number | 'ALL';
  sortBy?: SaintSortMode;
  lang?: string;
}

export interface SaintMonthGroup {
  month: number | null; // 1..12, or null for undated profiles placed at the end
  saints: SaintProfile[];
}

/**
 * Extracts validated (month, day) parts from numeric fields or a DD/MM string.
 * Returns null if the feast date is missing, invalid, or marked unknown (e.g. "Chưa rõ").
 */
export function parseFeastDateParts(input: {
  feastMonth?: number | null;
  feastDay?: number | null;
  feastDate?: string | null;
}): { month: number; day: number } | null {
  const m = input.feastMonth;
  const d = input.feastDay;
  if (
    typeof m === 'number' &&
    typeof d === 'number' &&
    Number.isInteger(m) &&
    Number.isInteger(d) &&
    m >= 1 &&
    m <= 12 &&
    d >= 1 &&
    d <= 31
  ) {
    return { month: m, day: d };
  }

  if (typeof input.feastDate === 'string' && input.feastDate.trim().length > 0) {
    const match = input.feastDate.trim().match(/^0?(\d{1,2})[/-]0?(\d{1,2})$/);
    if (match) {
      const parsedDay = Number(match[1]);
      const parsedMonth = Number(match[2]);
      if (
        Number.isInteger(parsedMonth) &&
        Number.isInteger(parsedDay) &&
        parsedMonth >= 1 &&
        parsedMonth <= 12 &&
        parsedDay >= 1 &&
        parsedDay <= 31
      ) {
        return { month: parsedMonth, day: parsedDay };
      }
    }
  }

  return null;
}

export function hasValidFeastDate(
  saint: Pick<SaintProfile, 'feastMonth' | 'feastDay'> & { feastDate?: string }
): boolean {
  return parseFeastDateParts(saint) !== null;
}

export function formatSaintFeastDate(
  saint: Pick<SaintProfile, 'feastMonth' | 'feastDay'> & { feastDate?: string },
  lang = 'vi'
): string {
  const parts = parseFeastDateParts(saint);
  if (!parts) {
    return lang === 'vi' ? 'Chưa rõ' : 'Undated';
  }
  return `${String(parts.day).padStart(2, '0')}/${String(parts.month).padStart(2, '0')}`;
}

export function buildSaintSearchDateTokens(feastDay: number, feastMonth: number): string {
  const parts = parseFeastDateParts({ feastDay, feastMonth });
  if (!parts) return 'chua ro undated';
  const dd = String(parts.day).padStart(2, '0');
  const mm = String(parts.month).padStart(2, '0');
  return `${parts.day}/${parts.month} ${dd}/${mm} thang ${parts.month} thang ${mm}`;
}

function getSaintSortableName(saint: SaintProfile, lang = 'vi'): string {
  return (
    saint.translations[lang]?.fullName ??
    saint.translations.vi?.fullName ??
    saint.translations.en?.fullName ??
    saint.id
  );
}

/**
 * Default Vincentian liturgical calendar-year comparator (01/01 -> 31/12):
 * 1. Profiles with valid feast dates come before undated/invalid profiles.
 * 2. Ascending Month (1 -> 12), then ascending Day (1 -> 31).
 * 3. Same-day tie-breaker: Canonization Rank (SAINT -> BLESSED -> VENERABLE -> SERVANT_OF_GOD).
 * 4. Final tie-breaker: Alphabetical localized fullName.
 */
export function compareSaintsByCalendarDate(
  a: SaintProfile,
  b: SaintProfile,
  lang = 'vi'
): number {
  const dateA = parseFeastDateParts(a);
  const dateB = parseFeastDateParts(b);

  if (dateA && !dateB) return -1;
  if (!dateA && dateB) return 1;

  if (dateA && dateB) {
    if (dateA.month !== dateB.month) return dateA.month - dateB.month;
    if (dateA.day !== dateB.day) return dateA.day - dateB.day;
  }

  const rankA = CANONIZATION_RANK_SORT_WEIGHT[a.canonizationRank] ?? 99;
  const rankB = CANONIZATION_RANK_SORT_WEIGHT[b.canonizationRank] ?? 99;
  if (rankA !== rankB) return rankA - rankB;

  const locale = lang === 'vi' ? 'vi' : 'en';
  return getSaintSortableName(a, lang).localeCompare(getSaintSortableName(b, lang), locale);
}

export function compareSaintsByMode(
  a: SaintProfile,
  b: SaintProfile,
  sortBy: SaintSortMode,
  lang = 'vi'
): number {
  const locale = lang === 'vi' ? 'vi' : 'en';
  if (sortBy === 'NAME_ASC') {
    const cmp = getSaintSortableName(a, lang).localeCompare(getSaintSortableName(b, lang), locale);
    if (cmp !== 0) return cmp;
    return compareSaintsByCalendarDate(a, b, lang);
  }
  if (sortBy === 'RANK') {
    const rankA = CANONIZATION_RANK_SORT_WEIGHT[a.canonizationRank] ?? 99;
    const rankB = CANONIZATION_RANK_SORT_WEIGHT[b.canonizationRank] ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return compareSaintsByCalendarDate(a, b, lang);
  }
  return compareSaintsByCalendarDate(a, b, lang);
}

/**
 * Groups an already-sorted list of saints into consecutive month sections (1..12)
 * with any undated saints grouped under `month: null` at the end.
 */
export function groupSaintsByFeastMonth(saints: readonly SaintProfile[]): SaintMonthGroup[] {
  const groups: SaintMonthGroup[] = [];
  for (const saint of saints) {
    const parts = parseFeastDateParts(saint);
    const month = parts ? parts.month : null;
    const last = groups[groups.length - 1];
    if (last && last.month === month) {
      last.saints.push(saint);
    } else {
      groups.push({ month, saints: [saint] });
    }
  }
  return groups;
}

export function filterAndSortHeritageSaints(
  saints: readonly SaintProfile[],
  options: HeritageSaintFilterOptions
): SaintProfile[] {
  const {
    query = '',
    rank = 'ALL',
    branch = 'ALL',
    country = 'ALL',
    month = 'ALL',
    sortBy = 'FEAST_DATE',
    lang = 'vi',
  } = options;

  const tokens = tokenizeKeywordQuery(query);
  const scored: Array<{ saint: SaintProfile; score: number }> = [];

  for (const saint of saints) {
    if (rank !== 'ALL' && saint.canonizationRank !== rank) continue;
    if (branch !== 'ALL' && saint.branchCode !== branch) continue;
    if (country !== 'ALL' && saint.countryCode !== country) continue;
    if (month !== 'ALL') {
      const parts = parseFeastDateParts(saint);
      if (!parts || parts.month !== month) continue;
    }

    if (tokens.length === 0) {
      scored.push({ saint, score: 1 });
      continue;
    }

    const loc = saint.translations[lang] ?? saint.translations.vi ?? saint.translations.en;
    const vi = saint.translations.vi;
    const en = saint.translations.en;
    const bioPlain = richHtmlToPlainText(loc?.fullBiography ?? '');

    const score = scoreKeywordFields(
      [
        { text: loc?.fullName ?? '', weight: 10 },
        { text: `${vi?.fullName ?? ''} ${en?.fullName ?? ''}`, weight: 8 },
        { text: buildSaintSearchDateTokens(saint.feastDay, saint.feastMonth), weight: 7 },
        { text: `${saint.branchCode} ${saint.countryCode}`, weight: 6 },
        { text: `${loc?.religiousTitle ?? ''} ${loc?.countryName ?? ''}`, weight: 5 },
        { text: loc?.famousQuote ?? '', weight: 3 },
        { text: loc?.shortBio ?? '', weight: 2 },
        { text: bioPlain, weight: 1 },
      ],
      tokens
    );

    if (score > 0) {
      scored.push({ saint, score });
    }
  }

  scored.sort((a, b) => {
    if (tokens.length > 0 && b.score !== a.score) {
      return b.score - a.score;
    }
    return compareSaintsByMode(a.saint, b.saint, sortBy, lang);
  });

  return scored.map((entry) => entry.saint);
}

export function filterAndSortAdminSaints(
  saints: readonly SaintProfile[],
  options: AdminSaintFilterOptions
): SaintProfile[] {
  const {
    query = '',
    qualityFilter = 'ALL',
    branch = 'ALL',
    rank = 'ALL',
    feastMonth = 'ALL',
    sortBy = 'FEAST_DATE',
    lang = 'vi',
  } = options;

  const tokens = tokenizeKeywordQuery(query);
  const scored: Array<{ saint: SaintProfile; score: number }> = [];

  for (const saint of saints) {
    const missingPortrait = isSaintMissingPortrait(saint);
    const missingBio = isGenericOrMissingSaintBio(saint, lang);

    if (qualityFilter === 'MISSING_PORTRAIT' && !missingPortrait) continue;
    if (qualityFilter === 'MISSING_BIO' && !missingBio) continue;
    if (qualityFilter === 'COMPLETE' && (missingPortrait || missingBio)) continue;
    if (branch !== 'ALL' && saint.branchCode !== branch) continue;
    if (rank !== 'ALL' && saint.canonizationRank !== rank) continue;
    if (feastMonth !== 'ALL') {
      const parts = parseFeastDateParts(saint);
      if (!parts || parts.month !== feastMonth) continue;
    }

    if (tokens.length === 0) {
      scored.push({ saint, score: 1 });
      continue;
    }

    const vi = saint.translations.vi;
    const en = saint.translations.en;
    const viFullBioPlain = richHtmlToPlainText(vi?.fullBiography ?? '');
    const enFullBioPlain = richHtmlToPlainText(en?.fullBiography ?? '');

    const score = scoreKeywordFields(
      [
        { text: vi?.fullName ?? '', weight: 10 },
        { text: en?.fullName ?? '', weight: 8 },
        { text: buildSaintSearchDateTokens(saint.feastDay, saint.feastMonth), weight: 7 },
        { text: `${saint.branchCode} ${saint.countryCode} ${saint.id}`, weight: 6 },
        { text: `${vi?.religiousTitle ?? ''} ${en?.religiousTitle ?? ''}`, weight: 5 },
        { text: `${vi?.countryName ?? ''} ${en?.countryName ?? ''}`, weight: 4 },
        { text: `${vi?.famousQuote ?? ''} ${en?.famousQuote ?? ''}`, weight: 3 },
        { text: `${vi?.shortBio ?? ''} ${en?.shortBio ?? ''}`, weight: 2 },
        { text: `${viFullBioPlain} ${enFullBioPlain}`, weight: 1 },
      ],
      tokens
    );

    if (score > 0) {
      scored.push({ saint, score });
    }
  }

  scored.sort((a, b) => {
    if (tokens.length > 0 && b.score !== a.score) {
      return b.score - a.score;
    }
    if (sortBy === 'NEEDS_ATTENTION') {
      const attA =
        (isSaintMissingPortrait(a.saint) ? 2 : 0) +
        (isGenericOrMissingSaintBio(a.saint, lang) ? 1 : 0);
      const attB =
        (isSaintMissingPortrait(b.saint) ? 2 : 0) +
        (isGenericOrMissingSaintBio(b.saint, lang) ? 1 : 0);
      if (attB !== attA) return attB - attA;
      return compareSaintsByCalendarDate(a.saint, b.saint, lang);
    }
    return compareSaintsByMode(a.saint, b.saint, sortBy, lang);
  });

  return scored.map((entry) => entry.saint);
}

// ---------------------------------------------------------------------------
// 2. HERITAGE: SUPERIORS GENERAL
// ---------------------------------------------------------------------------

export type AdminSuperiorQualityFilter = 'ALL' | 'COMPLETE' | 'MISSING_PORTRAIT';
export type AdminSuperiorSortMode = 'ORDER_ASC' | 'ORDER_DESC' | 'NAME_ASC';

export function filterAndSortAdminSuperiors(
  superiors: readonly SuperiorGeneralProfile[],
  options: {
    query?: string;
    qualityFilter?: AdminSuperiorQualityFilter;
    sortBy?: AdminSuperiorSortMode;
  }
): SuperiorGeneralProfile[] {
  const { query = '', qualityFilter = 'ALL', sortBy = 'ORDER_ASC' } = options;
  const tokens = tokenizeKeywordQuery(query);
  const scored: Array<{ sup: SuperiorGeneralProfile; score: number }> = [];

  for (const sup of superiors) {
    const hasPortrait = Boolean(sup.portraitUrl && sup.portraitUrl.trim().length > 0);
    if (qualityFilter === 'MISSING_PORTRAIT' && hasPortrait) continue;
    if (qualityFilter === 'COMPLETE' && !hasPortrait) continue;

    if (tokens.length === 0) {
      scored.push({ sup, score: 1 });
      continue;
    }

    const vi = sup.translations.vi;
    const en = sup.translations.en;
    const ordinalText = `#${sup.orderNumber} #${String(sup.orderNumber).padStart(2, '0')} ${formatRomanNumeral(sup.orderNumber)} doi ${sup.orderNumber}`;
    const termText = `${sup.termStartYear} ${sup.termEndYear ?? 'hien nay present'} ${sup.birthYear ?? ''} ${sup.deathYear ?? ''}`;

    const score = scoreKeywordFields(
      [
        { text: vi?.fullName ?? '', weight: 10 },
        { text: en?.fullName ?? '', weight: 8 },
        { text: ordinalText, weight: 7 },
        { text: `${sup.nationalityCode} ${termText}`, weight: 5 },
        { text: `${vi?.birthPlace ?? ''} ${en?.birthPlace ?? ''}`, weight: 4 },
        { text: `${vi?.education ?? ''} ${en?.education ?? ''}`, weight: 3 },
        {
          text: `${richHtmlToPlainText(vi?.summaryBio ?? '')} ${richHtmlToPlainText(en?.summaryBio ?? '')}`,
          weight: 2,
        },
      ],
      tokens
    );

    if (score > 0) {
      scored.push({ sup, score });
    }
  }

  scored.sort((a, b) => {
    if (tokens.length > 0 && b.score !== a.score) return b.score - a.score;
    if (sortBy === 'ORDER_DESC') return b.sup.orderNumber - a.sup.orderNumber;
    if (sortBy === 'NAME_ASC') {
      const nA = a.sup.translations.vi?.fullName ?? a.sup.id;
      const nB = b.sup.translations.vi?.fullName ?? b.sup.id;
      return nA.localeCompare(nB, 'vi');
    }
    return a.sup.orderNumber - b.sup.orderNumber;
  });

  return scored.map((entry) => entry.sup);
}

// ---------------------------------------------------------------------------
// 3. HERITAGE: LIBRARY BOOKS & GLOBAL PROVINCES
// ---------------------------------------------------------------------------

export function filterAdminBooks(
  books: readonly LibraryBook[],
  query: string
): LibraryBook[] {
  const tokens = tokenizeKeywordQuery(query);
  if (tokens.length === 0) return [...books];
  return books.filter((bk) => {
    const vi = bk.translations.vi;
    const en = bk.translations.en;
    const chapterTitles = bk.chapters
      .map((ch) => `${ch.translations.vi?.title ?? ''} ${ch.translations.en?.title ?? ''}`)
      .join(' ');
    return (
      scoreKeywordFields(
        [
          { text: `${vi?.title ?? ''} ${en?.title ?? ''}`, weight: 10 },
          { text: `${vi?.authorDisplay ?? ''} ${en?.authorDisplay ?? ''}`, weight: 6 },
          { text: `${vi?.subtitle ?? ''} ${vi?.description ?? ''} ${bk.category} ${bk.publicationYear ?? ''}`, weight: 3 },
          { text: chapterTitles, weight: 2 },
        ],
        tokens
      ) > 0
    );
  });
}

export function filterAdminProvinces(
  provinces: readonly GlobalProvinceItem[],
  options: { query?: string; conference?: string }
): GlobalProvinceItem[] {
  const { query = '', conference = 'ALL' } = options;
  const tokens = tokenizeKeywordQuery(query);
  return provinces.filter((pv) => {
    if (conference !== 'ALL' && pv.conferenceCode !== conference) return false;
    if (tokens.length === 0) return true;
    const vi = pv.translations.vi;
    const en = pv.translations.en;
    return (
      scoreKeywordFields(
        [
          { text: `${vi?.name ?? ''} ${en?.name ?? ''}`, weight: 10 },
          { text: `${pv.conferenceCode} ${pv.branchCode} ${pv.headquartersCity}`, weight: 6 },
          { text: `${pv.countries.join(' ')} ${vi?.ministryFields ?? ''} ${en?.ministryFields ?? ''}`, weight: 3 },
        ],
        tokens
      ) > 0
    );
  });
}

// ---------------------------------------------------------------------------
// 4. PRAYERS TREASURY & LEGACY HOURS BUNDLES
// ---------------------------------------------------------------------------

export type AdminPrayerSortMode = 'DEFAULT' | 'TITLE_ASC' | 'CATEGORY';

export function filterAndSortAdminPrayers(
  prayers: readonly VincentianPrayerItem[],
  options: {
    query?: string;
    category?: PrayerCategory | 'ALL';
    categories?: readonly PrayerCategoryRecord[];
    sortBy?: AdminPrayerSortMode;
  }
): VincentianPrayerItem[] {
  const { query = '', category = 'ALL', categories, sortBy = 'DEFAULT' } = options;
  const tokens = tokenizeKeywordQuery(query);
  const scored: Array<{ prayer: VincentianPrayerItem; score: number; index: number }> = [];

  prayers.forEach((prayer, index) => {
    const resolvedCatId = resolvePrayerCategoryId(prayer, categories);
    if (category === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
      if (resolvedCatId !== null) return;
    } else if (category !== 'ALL' && resolvedCatId !== category) {
      return;
    }
    if (tokens.length === 0) {
      scored.push({ prayer, score: 1, index });
      return;
    }

    const vi = prayer.translations.vi;
    const en = prayer.translations.en;
    const la = prayer.translations.la;
    const bodyText = [
      ...(vi?.blocks ?? []),
      ...(en?.blocks ?? []),
      ...(la?.blocks ?? []),
    ]
      .map((b) => richHtmlToPlainText(b.text))
      .join(' ');
    const catLabelVi = getDynamicPrayerCategoryLabel(resolvedCatId, categories, 'vi', 'ADMIN');

    const score = scoreKeywordFields(
      [
        { text: vi?.title ?? '', weight: 10 },
        { text: `${en?.title ?? ''} ${la?.title ?? ''}`, weight: 8 },
        { text: `${prayer.slug} ${resolvedCatId ?? 'chua-phan-loai'} ${catLabelVi}`, weight: 6 },
        { text: `${vi?.rubricInstruction ?? ''} ${en?.rubricInstruction ?? ''}`, weight: 4 },
        { text: bodyText, weight: 2 },
      ],
      tokens
    );

    if (score > 0) {
      scored.push({ prayer, score, index });
    }
  });

  const orderMap = new Map<string, number>();
  if (categories) {
    categories.forEach((cat, idx) => {
      orderMap.set(cat.id, cat.sortOrder ?? idx + 1);
    });
  }

  scored.sort((a, b) => {
    if (tokens.length > 0 && b.score !== a.score) return b.score - a.score;
    if (sortBy === 'TITLE_ASC') {
      const tA = a.prayer.translations.vi?.title ?? a.prayer.slug;
      const tB = b.prayer.translations.vi?.title ?? b.prayer.slug;
      return tA.localeCompare(tB, 'vi');
    }
    if (sortBy === 'CATEGORY') {
      const catA = resolvePrayerCategoryId(a.prayer, categories);
      const catB = resolvePrayerCategoryId(b.prayer, categories);
      if (catA !== catB) {
        if (!catA) return 1;
        if (!catB) return -1;
        const ordA = orderMap.get(catA) ?? 999;
        const ordB = orderMap.get(catB) ?? 999;
        if (ordA !== ordB) return ordA - ordB;
        return catA.localeCompare(catB);
      }
      const tA = a.prayer.translations.vi?.title ?? a.prayer.slug;
      const tB = b.prayer.translations.vi?.title ?? b.prayer.slug;
      return tA.localeCompare(tB, 'vi');
    }
    return a.index - b.index;
  });

  return scored.map((entry) => entry.prayer);
}

// ---------------------------------------------------------------------------
// 5. LITURGY HOURS: CELEBRATIONS & SLOTS ADVANCED FILTERING
// ---------------------------------------------------------------------------

export type AdminCelebrationRankFilter =
  | 'ALL'
  | 'SOLEMNITY'
  | 'FEAST'
  | 'MEMORIAL'
  | 'OPTIONAL_MEMORIAL';

export type AdminCelebrationOverrideFilter = 'ALL' | 'HAS_OVERRIDES' | 'INHERITED_ONLY';
export type AdminCelebrationSortMode = 'DATE_ASC' | 'OVERRIDES_FIRST' | 'NAME_ASC';

const LITURGICAL_COLOR_KEYWORDS_VI: Record<string, string> = {
  WHITE: 'trang white',
  RED: 'do red tu dao',
  GREEN: 'xanh luc green thuong nien',
  VIOLET: 'tim violet vong chay',
  ROSE: 'hong rose',
  GOLD: 'vang gold',
};

export function classifyCelebrationRankBucket(
  baseRankCode: string | undefined
): Exclude<AdminCelebrationRankFilter, 'ALL'> {
  const code = (baseRankCode ?? '').toUpperCase();
  if (code.includes('SOLEMNITY')) return 'SOLEMNITY';
  if (code.includes('FEAST')) return 'FEAST';
  if (code.includes('OPTIONAL')) return 'OPTIONAL_MEMORIAL';
  return 'MEMORIAL';
}

export function getCelebrationRankLabelVi(baseRankCode: string | undefined): string {
  const bucket = classifyCelebrationRankBucket(baseRankCode);
  switch (bucket) {
    case 'SOLEMNITY':
      return 'Lễ Trọng';
    case 'FEAST':
      return 'Lễ Kính';
    case 'OPTIONAL_MEMORIAL':
      return 'Lễ Nhớ Tự Do';
    default:
      return 'Lễ Nhớ';
  }
}

function collectLayerOverridePlainText(
  overridesBundle: HourSlotOverridesBundle | undefined,
  layerKey: string
): { customSlotCount: number; customHourCount: number; plainText: string } {
  const hoursMap = overridesBundle?.[layerKey];
  if (!hoursMap) return { customSlotCount: 0, customHourCount: 0, plainText: '' };

  let customSlotCount = 0;
  let customHourCount = 0;
  const chunks: string[] = [];

  for (const slotsMap of Object.values(hoursMap)) {
    const entries = Object.values(slotsMap ?? {});
    if (entries.length > 0) {
      customHourCount += 1;
      customSlotCount += entries.length;
      for (const slotVal of entries) {
        if (slotVal?.citation) chunks.push(slotVal.citation);
        if (slotVal?.textByLang) {
          for (const txt of Object.values(slotVal.textByLang)) {
            if (txt) chunks.push(richHtmlToPlainText(txt));
          }
        }
      }
    }
  }

  return {
    customSlotCount,
    customHourCount,
    plainText: chunks.join(' '),
  };
}

export interface FilterAdminCelebrationsParams {
  celebrations: readonly CelebrationRecord[];
  scope: 'VINCENTIAN_FEAST' | 'GENERAL_FEAST';
  query?: string;
  seasonFilter?: AdminSeasonFilterValue;
  weekFilter?: AdminWeekFilterValue;
  rankFilter?: AdminCelebrationRankFilter;
  overrideFilter?: AdminCelebrationOverrideFilter;
  monthFilter?: number | 'ALL';
  sortBy?: AdminCelebrationSortMode;
  referenceYear: number;
  overridesBundle?: HourSlotOverridesBundle;
}

export function filterAndSortAdminCelebrations(
  params: FilterAdminCelebrationsParams
): CelebrationRecord[] {
  const {
    celebrations,
    scope,
    query = '',
    seasonFilter = 'ALL',
    weekFilter = 'ALL',
    rankFilter = 'ALL',
    overrideFilter = 'ALL',
    monthFilter = 'ALL',
    sortBy = 'DATE_ASC',
    referenceYear,
    overridesBundle,
  } = params;

  const tokens = tokenizeKeywordQuery(query);
  const scored: Array<{
    celebration: CelebrationRecord;
    score: number;
    customSlotCount: number;
    resolvedISO: string;
  }> = [];

  for (const cel of celebrations) {
    if (
      !matchesAdminSeasonWeekFilter({
        celebration: cel,
        seasonFilter,
        weekFilter,
        referenceYear,
      })
    ) {
      continue;
    }

    if (rankFilter !== 'ALL' && classifyCelebrationRankBucket(cel.baseRankCode) !== rankFilter) {
      continue;
    }

    const resolvedISO = resolveCelebrationDateISOForYear(cel, referenceYear) ?? '';
    const resolvedMonth = resolvedISO ? Number(resolvedISO.slice(5, 7)) : cel.fixedMonth ?? 0;
    const resolvedDay = resolvedISO ? Number(resolvedISO.slice(8, 10)) : cel.fixedDay ?? 0;

    if (monthFilter !== 'ALL' && resolvedMonth !== monthFilter) {
      continue;
    }

    const layerKey =
      scope === 'VINCENTIAN_FEAST'
        ? makeVincentianLayerKey(cel.slug)
        : makeFeastLayerKey(cel.slug);
    const overrideInfo = collectLayerOverridePlainText(overridesBundle, layerKey);

    if (overrideFilter === 'HAS_OVERRIDES' && overrideInfo.customSlotCount === 0) continue;
    if (overrideFilter === 'INHERITED_ONLY' && overrideInfo.customSlotCount > 0) continue;

    if (tokens.length === 0) {
      scored.push({
        celebration: cel,
        score: 1,
        customSlotCount: overrideInfo.customSlotCount,
        resolvedISO: resolvedISO || '9999-99-99',
      });
      continue;
    }

    const dateTokens =
      resolvedDay && resolvedMonth
        ? buildSaintSearchDateTokens(resolvedDay, resolvedMonth)
        : 'di dong movable';
    const rankVi = getCelebrationRankLabelVi(cel.baseRankCode);
    const colorKw = LITURGICAL_COLOR_KEYWORDS_VI[cel.liturgicalColor] ?? cel.liturgicalColor;
    const vi = cel.translations?.vi;
    const en = cel.translations?.en;

    const score = scoreKeywordFields(
      [
        { text: vi?.title ?? '', weight: 10 },
        { text: en?.title ?? '', weight: 8 },
        { text: dateTokens, weight: 7 },
        { text: `${cel.slug} ${rankVi} ${cel.baseRankCode}`, weight: 6 },
        { text: `${colorKw} ${vi?.subtitle ?? ''} ${vi?.shortNote ?? ''}`, weight: 4 },
        { text: overrideInfo.plainText, weight: 2 },
      ],
      tokens
    );

    if (score > 0) {
      scored.push({
        celebration: cel,
        score,
        customSlotCount: overrideInfo.customSlotCount,
        resolvedISO: resolvedISO || '9999-99-99',
      });
    }
  }

  scored.sort((a, b) => {
    if (tokens.length > 0 && b.score !== a.score) return b.score - a.score;
    const titleA = a.celebration.translations?.vi?.title ?? a.celebration.slug;
    const titleB = b.celebration.translations?.vi?.title ?? b.celebration.slug;

    if (sortBy === 'OVERRIDES_FIRST') {
      if (b.customSlotCount !== a.customSlotCount) {
        return b.customSlotCount - a.customSlotCount;
      }
    }
    if (sortBy === 'NAME_ASC') {
      return titleA.localeCompare(titleB, 'vi');
    }
    if (a.resolvedISO !== b.resolvedISO) {
      return a.resolvedISO.localeCompare(b.resolvedISO);
    }
    return titleA.localeCompare(titleB, 'vi');
  });

  return scored.map((entry) => entry.celebration);
}

// ---------------------------------------------------------------------------
// 6. LITURGY HOURS: IN-HOUR SLOT FILTERING
// ---------------------------------------------------------------------------

export type AdminSlotStatusFilter = 'ALL' | 'OVERRIDDEN' | 'INHERITED';

export function filterAdminHourSlots(params: {
  applicableSlots: readonly LiturgicalSlotDefinition[];
  resolvedSlots: Record<LiturgicalSlotId, ResolvedSlotEntry>;
  editingSlotIds: ReadonlySet<LiturgicalSlotId>;
  hourType: LiturgicalHourType;
  lang: string;
  query?: string;
  statusFilter?: AdminSlotStatusFilter;
}): LiturgicalSlotDefinition[] {
  const {
    applicableSlots,
    resolvedSlots,
    editingSlotIds,
    hourType,
    lang,
    query = '',
    statusFilter = 'ALL',
  } = params;

  const tokens = tokenizeKeywordQuery(query);

  return applicableSlots.filter((def) => {
    const entry = resolvedSlots[def.id];
    const isOverridden = Boolean(
      entry?.isOverriddenAtCurrentLayer || editingSlotIds.has(def.id)
    );

    if (statusFilter === 'OVERRIDDEN' && !isOverridden) return false;
    if (statusFilter === 'INHERITED' && isOverridden) return false;

    if (tokens.length === 0) return true;

    const slotTitle = getSlotDisplayLabel(def.id, hourType, 'vi');
    const ownText =
      entry?.effectiveValue?.textByLang?.[lang] ?? entry?.effectiveValue?.textByLang?.vi ?? '';
    const inheritedText =
      entry?.inheritedFallbackValue?.textByLang?.[lang] ??
      entry?.inheritedFallbackValue?.textByLang?.vi ??
      '';
    const citation =
      entry?.effectiveValue?.citation ?? entry?.inheritedFallbackValue?.citation ?? '';

    return (
      scoreKeywordFields(
        [
          { text: `${slotTitle} ${def.labelVi} ${def.labelEn} ${def.id}`, weight: 10 },
          { text: `${def.descriptionVi} ${citation}`, weight: 5 },
          { text: richHtmlToPlainText(ownText), weight: 3 },
          { text: richHtmlToPlainText(inheritedText), weight: 2 },
        ],
        tokens
      ) > 0
    );
  });
}
