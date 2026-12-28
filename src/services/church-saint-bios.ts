import type { SaintProfile } from '../types/heritage';
import type { RomanSaintBioEntry } from '../data/roman-saints-biographies';

export const CHURCH_SAINT_BIOS_STORAGE_KEY = 'vincentian_church_saint_bios_v1';

export const CHURCH_SAINT_BIO_RANKS = [
  'Lễ Trọng',
  'Lễ Kính',
  'Lễ Nhớ',
  'Lễ Nhớ Tự Do',
] as const;

export type ChurchSaintBioRank = (typeof CHURCH_SAINT_BIO_RANKS)[number];

export const CHURCH_SAINT_BIO_ALLOWED_KEYS = [
  'dateKey',
  'title',
  'rank',
  'summary',
  'fullBio',
  'sourceUrl',
  'visibility',
  'updatedBy',
  'updatedAt',
] as const;

export const CHURCH_SAINT_BIO_TITLE_MAX_LEN = 200;
export const CHURCH_SAINT_BIO_SUMMARY_MAX_LEN = 2000;
export const CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN = 30000;
export const CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN = 500;
export const CHURCH_SAINT_BIO_UID_MAX_LEN = 128;

export const MONTH_DAY_KEY_REGEX =
  /^((0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01])|(0[469]|11)-(0[1-9]|[12][0-9]|30)|02-(0[1-9]|[12][0-9]))$/;

export const CHURCH_SAINT_BIO_SOURCE_URL_REGEX = /^https?:\/\/[^\s]+$/;

export interface ChurchSaintBioRecord {
  dateKey: string;
  title: string;
  rank: ChurchSaintBioRank;
  summary: string;
  fullBio: string;
  sourceUrl?: string;
  visibility?: 'PUBLIC';
  updatedBy?: string;
  updatedAt?: string | null;
}

export interface ChurchSaintBioInput {
  dateKey: string;
  title: string;
  rank: string;
  summary: string;
  fullBio?: string;
  sourceUrl?: string;
}

export interface ChurchSaintBioFirestorePayload<TTimestamp = unknown> {
  dateKey: string;
  title: string;
  rank: ChurchSaintBioRank;
  summary: string;
  fullBio: string;
  sourceUrl: string;
  visibility: 'PUBLIC';
  updatedBy: string;
  updatedAt: TTimestamp;
}

export type ChurchSaintBioValidationResult =
  | {
      ok: true;
      record: ChurchSaintBioRecord;
    }
  | {
      ok: false;
      error: string;
      field?: 'dateKey' | 'title' | 'rank' | 'summary' | 'fullBio' | 'sourceUrl' | 'updatedBy';
    };

/**
 * Validates MM-DD date key matching firestore.rules `isValidMonthDayKey`.
 * Allows 12-28 and 02-29; rejects 02-30, 13-01, 2026-12-28, etc.
 */
export function isValidMonthDayKey(dateKey: unknown): dateKey is string {
  return (
    typeof dateKey === 'string' &&
    dateKey.length === 5 &&
    MONTH_DAY_KEY_REGEX.test(dateKey)
  );
}

/**
 * Normalizes rank to Unicode NFC and validates against the 4 allowed ranks.
 */
export function normalizeChurchSaintBioRank(rank: unknown): ChurchSaintBioRank | null {
  if (typeof rank !== 'string') return null;
  const nfc = rank.normalize('NFC').trim();
  return (CHURCH_SAINT_BIO_RANKS as readonly string[]).includes(nfc)
    ? (nfc as ChurchSaintBioRank)
    : null;
}

/**
 * Validates optional sourceUrl matching firestore.rules (`''` or `^https?://[^\s]+$` <= 500).
 */
export function isValidChurchSaintBioSourceUrl(url: unknown): boolean {
  if (url === undefined || url === null) return true;
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length > CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN) return false;
  return trimmed === '' || CHURCH_SAINT_BIO_SOURCE_URL_REGEX.test(trimmed);
}

/**
 * Client-side validation matching `isValidChurchSaintBioDoc` in firestore.rules.
 */
export function validateChurchSaintBioInput(
  input: ChurchSaintBioInput
): ChurchSaintBioValidationResult {
  const dateKey = typeof input?.dateKey === 'string' ? input.dateKey.trim() : '';
  if (!isValidMonthDayKey(dateKey)) {
    return {
      ok: false,
      field: 'dateKey',
      error: 'Mã ngày phải đúng định dạng MM-DD hợp lệ (ví dụ: 12-28, 02-29).',
    };
  }

  const title = typeof input?.title === 'string' ? input.title.normalize('NFC').trim() : '';
  if (title.length < 1 || title.length > CHURCH_SAINT_BIO_TITLE_MAX_LEN) {
    return {
      ok: false,
      field: 'title',
      error: `Tên lễ / vị Thánh bắt buộc nhập (tối đa ${CHURCH_SAINT_BIO_TITLE_MAX_LEN} ký tự).`,
    };
  }

  const rank = normalizeChurchSaintBioRank(input?.rank);
  if (!rank) {
    return {
      ok: false,
      field: 'rank',
      error: `Bậc lễ phải thuộc một trong 4 giá trị: ${CHURCH_SAINT_BIO_RANKS.join(', ')}.`,
    };
  }

  const summary = typeof input?.summary === 'string' ? input.summary.normalize('NFC').trim() : '';
  if (summary.length < 1 || summary.length > CHURCH_SAINT_BIO_SUMMARY_MAX_LEN) {
    return {
      ok: false,
      field: 'summary',
      error: `Tiểu sử ngắn bắt buộc nhập (tối đa ${CHURCH_SAINT_BIO_SUMMARY_MAX_LEN} ký tự).`,
    };
  }

  const fullBio =
    typeof input?.fullBio === 'string' ? input.fullBio.normalize('NFC') : '';
  if (fullBio.length > CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN) {
    return {
      ok: false,
      field: 'fullBio',
      error: `Tiểu sử đầy đủ không được vượt quá ${CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN} ký tự.`,
    };
  }

  const sourceUrl =
    typeof input?.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  if (!isValidChurchSaintBioSourceUrl(sourceUrl)) {
    return {
      ok: false,
      field: 'sourceUrl',
      error: `Đường dẫn nguồn phải để trống hoặc bắt đầu bằng http:// / https:// (không có khoảng trắng, tối đa ${CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN} ký tự).`,
    };
  }

  return {
    ok: true,
    record: {
      dateKey,
      title,
      rank,
      summary,
      fullBio,
      sourceUrl,
      visibility: 'PUBLIC',
    },
  };
}

/**
 * Builds the exact 9-key payload accepted by `firestore.rules` for `church_saint_bios/{dateKey}`.
 */
export function buildChurchSaintBioFirestorePayload<TTimestamp>(
  input: ChurchSaintBioInput,
  uid: string,
  updatedAt: TTimestamp
): ChurchSaintBioFirestorePayload<TTimestamp> {
  const validated = validateChurchSaintBioInput(input);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const safeUid = typeof uid === 'string' ? uid.trim() : '';
  if (safeUid.length < 1 || safeUid.length > CHURCH_SAINT_BIO_UID_MAX_LEN) {
    throw new Error('Thiếu mã định danh Quản trị viên (UID) hợp lệ để đồng bộ lên Cloud.');
  }

  return {
    dateKey: validated.record.dateKey,
    title: validated.record.title,
    rank: validated.record.rank,
    summary: validated.record.summary,
    fullBio: validated.record.fullBio,
    sourceUrl: validated.record.sourceUrl ?? '',
    visibility: 'PUBLIC',
    updatedBy: safeUid,
    updatedAt,
  };
}

/**
 * Sanitizes an unknown Firestore or cached object into a valid `ChurchSaintBioRecord`.
 */
export function sanitizeChurchSaintBioDoc(
  raw: unknown,
  fallbackDateKey?: string
): ChurchSaintBioRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const dateKey =
    typeof obj.dateKey === 'string' && obj.dateKey.trim()
      ? obj.dateKey.trim()
      : (fallbackDateKey ?? '').trim();

  const validated = validateChurchSaintBioInput({
    dateKey,
    title: typeof obj.title === 'string' ? obj.title : '',
    rank: typeof obj.rank === 'string' ? obj.rank : '',
    summary: typeof obj.summary === 'string' ? obj.summary : '',
    fullBio: typeof obj.fullBio === 'string' ? obj.fullBio : '',
    sourceUrl: typeof obj.sourceUrl === 'string' ? obj.sourceUrl : '',
  });
  if (!validated.ok) return null;

  let updatedAt: string | null = null;
  const rawUpdatedAt = obj.updatedAt;
  if (rawUpdatedAt && typeof (rawUpdatedAt as { toDate?: unknown }).toDate === 'function') {
    try {
      updatedAt = ((rawUpdatedAt as { toDate: () => Date }).toDate()).toISOString();
    } catch {
      updatedAt = null;
    }
  } else if (typeof rawUpdatedAt === 'string' && rawUpdatedAt.trim()) {
    updatedAt = rawUpdatedAt.trim();
  }

  return {
    ...validated.record,
    visibility: 'PUBLIC',
    updatedBy:
      typeof obj.updatedBy === 'string' && obj.updatedBy.trim()
        ? obj.updatedBy.trim()
        : undefined,
    updatedAt,
  };
}

/**
 * Sorts General Calendar Saint biographies strictly from 01-01 to 12-31.
 */
export function sortChurchSaintBioRecords(
  records: Iterable<ChurchSaintBioRecord>
): ChurchSaintBioRecord[] {
  return Array.from(records).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

/**
 * Converts an array/iterable of records into a `Record<string, ChurchSaintBioRecord>`
 * with keys inserted in deterministic ascending `MM-DD` order (`01-01` -> `12-31`).
 */
export function buildSortedChurchSaintBioMap(
  records: Iterable<ChurchSaintBioRecord>
): Record<string, ChurchSaintBioRecord> {
  const sorted = sortChurchSaintBioRecords(records);
  const map: Record<string, ChurchSaintBioRecord> = {};
  for (const rec of sorted) {
    if (isValidMonthDayKey(rec.dateKey)) {
      map[rec.dateKey] = rec;
    }
  }
  return map;
}

/**
 * Detects Firestore permission-denied errors across SDK error objects and wrapped messages.
 */
export function isPermissionDeniedError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === 'object' && error !== null) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && /permission[-_]?denied/i.test(code)) {
      return true;
    }
  }
  const msg = error instanceof Error ? error.message : String(error);
  return /permission[-_\s]?denied|missing or insufficient permissions/i.test(msg);
}

/**
 * Resolves MM-DD key from celebration `sourceMonth`/`sourceDay` or fallback `localDateISO.slice(5, 10)`.
 */
export function extractMonthDayKey(params: {
  sourceMonth?: number | null;
  sourceDay?: number | null;
  localDateISO?: string | null;
}): string | null {
  if (
    typeof params.sourceMonth === 'number' &&
    Number.isInteger(params.sourceMonth) &&
    typeof params.sourceDay === 'number' &&
    Number.isInteger(params.sourceDay)
  ) {
    const candidate = `${String(params.sourceMonth).padStart(2, '0')}-${String(
      params.sourceDay
    ).padStart(2, '0')}`;
    if (isValidMonthDayKey(candidate)) {
      return candidate;
    }
  }
  if (typeof params.localDateISO === 'string' && params.localDateISO.length >= 10) {
    const slice = params.localDateISO.slice(5, 10);
    if (isValidMonthDayKey(slice)) {
      return slice;
    }
  }
  return null;
}

/**
 * Splits `fullBio` plain text into readable paragraphs.
 */
export function splitChurchSaintFullBioParagraphs(fullBio: string | null | undefined): string[] {
  if (!fullBio || typeof fullBio !== 'string') return [];
  const normalized = fullBio.normalize('NFC').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const byBlankLines = normalized
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (byBlankLines.length > 1) {
    return byBlankLines;
  }
  return normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/**
 * Maps liturgical engine rankCode / rankLabel to one of the 4 NFC `ChurchSaintBioRank` values.
 */
export function mapLiturgicalRankToChurchSaintBioRank(
  rankCode?: string | null,
  rankLabel?: string | null
): ChurchSaintBioRank {
  const code = (rankCode ?? '').trim().toUpperCase();
  const label = (rankLabel ?? '').normalize('NFC').trim().toLowerCase();

  if (code.includes('SOLEMNITY') || label.includes('lễ trọng') || label.includes('solemnity')) {
    return 'Lễ Trọng';
  }
  if (code.includes('FEAST') || label.includes('lễ kính') || label.includes('feast')) {
    return 'Lễ Kính';
  }
  if (
    code.includes('OPT_MEMORIAL') ||
    code.includes('OPTIONAL') ||
    label.includes('tự do') ||
    label.includes('optional')
  ) {
    return 'Lễ Nhớ Tự Do';
  }
  return 'Lễ Nhớ';
}

export interface DailySaintBioResolutionInput {
  linkedSaints: SaintProfile[];
  churchSaintBios: Record<string, ChurchSaintBioRecord>;
  sourceMonth?: number | null;
  sourceDay?: number | null;
  localDateISO?: string | null;
  isEligibleForRomanFallback: boolean;
  resolveRomanFallback: () => RomanSaintBioEntry | null;
}

export type DailySaintBioResolutionResult =
  | {
      tier: 'VINCENTIAN';
      dateKey: string | null;
      vincentianSaints: SaintProfile[];
      churchSaintBio: null;
      romanSaintBio: null;
    }
  | {
      tier: 'CHURCH_CALENDAR';
      dateKey: string;
      vincentianSaints: [];
      churchSaintBio: ChurchSaintBioRecord;
      romanSaintBio: null;
    }
  | {
      tier: 'ROMAN_FALLBACK';
      dateKey: string | null;
      vincentianSaints: [];
      churchSaintBio: null;
      romanSaintBio: RomanSaintBioEntry;
    }
  | {
      tier: 'NONE';
      dateKey: string | null;
      vincentianSaints: [];
      churchSaintBio: null;
      romanSaintBio: null;
    };

/**
 * 3-tier priority resolver for "TIỂU SỬ VỊ THÁNH HÔM NAY":
 * 1. Tier 1 (Highest): Vincentian Family celebration (`linkedSaints.length > 0`, honoring CM/DC).
 * 2. Tier 2: General Calendar biography from `church_saint_bios[dateKey]` (`MM-DD`).
 *    Always renders the card when an entry exists for `dateKey`.
 * 3. Tier 3 (Fallback): Built-in `resolveRomanSaintBiography(...)` when eligible.
 */
export function resolveDailySaintBiographyTier(
  input: DailySaintBioResolutionInput
): DailySaintBioResolutionResult {
  const dateKey = extractMonthDayKey({
    sourceMonth: input.sourceMonth,
    sourceDay: input.sourceDay,
    localDateISO: input.localDateISO,
  });

  // Tier 1: Vincentian Family Saints / Blesseds (respects CM/DC branch precedence)
  if (Array.isArray(input.linkedSaints) && input.linkedSaints.length > 0) {
    return {
      tier: 'VINCENTIAN',
      dateKey,
      vincentianSaints: input.linkedSaints,
      churchSaintBio: null,
      romanSaintBio: null,
    };
  }

  // Tier 2: Firestore `church_saint_bios[dateKey]` (always display card if present)
  if (dateKey && input.churchSaintBios && input.churchSaintBios[dateKey]) {
    return {
      tier: 'CHURCH_CALENDAR',
      dateKey,
      vincentianSaints: [],
      churchSaintBio: input.churchSaintBios[dateKey],
      romanSaintBio: null,
    };
  }

  // Tier 3: Fallback to built-in Roman Saint biographies
  if (input.isEligibleForRomanFallback) {
    const romanBio = input.resolveRomanFallback();
    if (romanBio) {
      return {
        tier: 'ROMAN_FALLBACK',
        dateKey,
        vincentianSaints: [],
        churchSaintBio: null,
        romanSaintBio: romanBio,
      };
    }
  }

  return {
    tier: 'NONE',
    dateKey,
    vincentianSaints: [],
    churchSaintBio: null,
    romanSaintBio: null,
  };
}

/**
 * Loads cached `church_saint_bios` map from `localStorage` (`vincentian_church_saint_bios_v1`).
 */
export function loadChurchSaintBiosFromLocalStorage(
  storage?: Pick<Storage, 'getItem'> | null
): Record<string, ChurchSaintBioRecord> {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return {};
  try {
    const raw = target.getItem(CHURCH_SAINT_BIOS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const validRecords: ChurchSaintBioRecord[] = [];
    for (const [key, val] of Object.entries(parsed)) {
      const sanitized = sanitizeChurchSaintBioDoc(val, key);
      if (sanitized) {
        validRecords.push(sanitized);
      }
    }
    return buildSortedChurchSaintBioMap(validRecords);
  } catch {
    return {};
  }
}

/**
 * Saves `church_saint_bios` map to `localStorage` (`vincentian_church_saint_bios_v1`).
 */
export function saveChurchSaintBiosToLocalStorage(
  map: Record<string, ChurchSaintBioRecord>,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    const sorted = buildSortedChurchSaintBioMap(Object.values(map));
    target.setItem(CHURCH_SAINT_BIOS_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore quota or restricted storage errors
  }
}

export interface ChurchSaintBioRefreshResult {
  ok: boolean;
  data: Record<string, ChurchSaintBioRecord>;
  preservedCache: boolean;
  permissionDenied: boolean;
  errorMessage?: string;
}

/**
 * Pulls `church_saint_bios` from Cloud while guaranteeing that network errors,
 * offline mode, or `permission-denied` NEVER wipe or overwrite the existing local cache.
 */
export async function syncChurchSaintBiosPreservingCache(options: {
  currentCache: Record<string, ChurchSaintBioRecord>;
  fetchFromCloud: () => Promise<Record<string, ChurchSaintBioRecord>>;
  persistCache: (next: Record<string, ChurchSaintBioRecord>) => Promise<void> | void;
}): Promise<ChurchSaintBioRefreshResult> {
  try {
    const cloudMap = await options.fetchFromCloud();
    const sorted = buildSortedChurchSaintBioMap(Object.values(cloudMap));
    await options.persistCache(sorted);
    return {
      ok: true,
      data: sorted,
      preservedCache: false,
      permissionDenied: false,
    };
  } catch (err) {
    return {
      ok: false,
      data: options.currentCache,
      preservedCache: true,
      permissionDenied: isPermissionDeniedError(err),
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Searches and filters `church_saint_bios` for Admin UI (matches title, summary, MM-DD + month filter).
 */
export function filterChurchSaintBios(
  records: ChurchSaintBioRecord[],
  options: { query?: string; month?: string }
): ChurchSaintBioRecord[] {
  const monthFilter = (options.month ?? 'ALL').trim();
  const q = (options.query ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase();
  const qNoAccent = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  const filtered = records.filter((item) => {
    if (monthFilter && monthFilter !== 'ALL') {
      const mm = item.dateKey.slice(0, 2);
      if (mm !== monthFilter.padStart(2, '0')) return false;
    }
    if (!q) return true;
    const haystack = `${item.dateKey} ${item.title} ${item.summary} ${item.rank}`
      .normalize('NFC')
      .toLowerCase();
    if (haystack.includes(q)) return true;
    const haystackNoAccent = haystack
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
    return haystackNoAccent.includes(qNoAccent);
  });

  return sortChurchSaintBioRecords(filtered);
}
