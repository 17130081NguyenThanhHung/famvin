import type { SaintProfile } from '../types/heritage';
import type { RomanSaintBioEntry } from '../data/roman-saints-biographies';

export const CHURCH_SAINT_BIOS_STORAGE_KEY = 'vincentian_church_saint_bios_v1';
export const CHURCH_SAINT_BIOS_LAST_SYNC_STORAGE_KEY = 'vincentian_church_saint_bios_last_sync_ms_v1';
export const CHURCH_SAINT_BIOS_SYNC_TTL_MS = 6 * 60 * 60 * 1000;

export const CHURCH_SAINT_BIO_LOCALES = ['vi', 'en', 'fr', 'es', 'it'] as const;
export type ChurchSaintBioLocale = (typeof CHURCH_SAINT_BIO_LOCALES)[number];

export const CHURCH_SAINT_BIO_LOCALE_LABELS: Record<ChurchSaintBioLocale, string> = {
  vi: 'Tiếng Việt',
  en: 'English',
  fr: 'Français',
  es: 'Español',
  it: 'Italiano',
};

export const CHURCH_SAINT_BIO_LOCALE_SHORT_LABELS: Record<ChurchSaintBioLocale, string> = {
  vi: 'VI',
  en: 'EN',
  fr: 'FR',
  es: 'ES',
  it: 'IT',
};

export const CHURCH_SAINT_BIO_RANKS = [
  'Lễ Trọng',
  'Lễ Kính',
  'Lễ Nhớ',
  'Lễ Nhớ Tự Do',
] as const;

export type ChurchSaintBioRank = (typeof CHURCH_SAINT_BIO_RANKS)[number];

export const CHURCH_SAINT_BIO_RANK_LABELS: Record<
  ChurchSaintBioRank,
  Record<ChurchSaintBioLocale, string>
> = {
  'Lễ Trọng': {
    vi: 'Lễ Trọng',
    en: 'Solemnity',
    fr: 'Solennité',
    es: 'Solemnidad',
    it: 'Solennità',
  },
  'Lễ Kính': {
    vi: 'Lễ Kính',
    en: 'Feast',
    fr: 'Fête',
    es: 'Fiesta',
    it: 'Festa',
  },
  'Lễ Nhớ': {
    vi: 'Lễ Nhớ',
    en: 'Memorial',
    fr: 'Mémoire',
    es: 'Memoria',
    it: 'Memoria',
  },
  'Lễ Nhớ Tự Do': {
    vi: 'Lễ Nhớ Tự Do',
    en: 'Optional Memorial',
    fr: 'Mémoire facultative',
    es: 'Memoria libre',
    it: 'Memoria facoltativa',
  },
};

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

export const CHURCH_SAINT_BIO_ALLOWED_KEYS_WITH_TRANSLATIONS = [
  ...CHURCH_SAINT_BIO_ALLOWED_KEYS,
  'translations',
] as const;

export const CHURCH_SAINT_BIO_TRANSLATION_ALLOWED_KEYS = [
  'title',
  'rank',
  'summary',
  'fullBio',
] as const;

export const CHURCH_SAINT_BIO_TITLE_MAX_LEN = 200;
export const CHURCH_SAINT_BIO_TRANSLATION_RANK_MAX_LEN = 80;
export const CHURCH_SAINT_BIO_SUMMARY_MAX_LEN = 2000;
export const CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN = 30000;
export const CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN = 500;
export const CHURCH_SAINT_BIO_UID_MAX_LEN = 128;

export const MONTH_DAY_KEY_REGEX =
  /^((0[13578]|1[02])-(0[1-9]|[12][0-9]|3[01])|(0[469]|11)-(0[1-9]|[12][0-9]|30)|02-(0[1-9]|[12][0-9]))$/;

export const CHURCH_SAINT_BIO_SOURCE_URL_REGEX = /^https?:\/\/[^\s]+$/;

export interface ChurchSaintBioTranslation {
  title?: string;
  rank?: string;
  summary?: string;
  fullBio?: string;
}

export type ChurchSaintBioTranslationsMap = Partial<
  Record<ChurchSaintBioLocale, ChurchSaintBioTranslation>
>;

export interface ChurchSaintBioRecord {
  dateKey: string;
  title: string;
  rank: ChurchSaintBioRank;
  summary: string;
  fullBio: string;
  sourceUrl?: string;
  translations?: ChurchSaintBioTranslationsMap;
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
  translations?: Record<string, unknown>;
}

export interface ChurchSaintBioFirestorePayload<TTimestamp = unknown> {
  dateKey: string;
  title: string;
  rank: ChurchSaintBioRank;
  summary: string;
  fullBio: string;
  sourceUrl: string;
  translations?: ChurchSaintBioTranslationsMap;
  visibility: 'PUBLIC';
  updatedBy: string;
  updatedAt: TTimestamp;
}

export interface ResolvedLocalizedChurchSaintBio {
  title: string;
  rank: string;
  summary: string;
  fullBio: string;
  resolvedLocale: ChurchSaintBioLocale;
  isFallback: boolean;
}

export type ChurchSaintBioValidationResult =
  | {
      ok: true;
      record: ChurchSaintBioRecord;
    }
  | {
      ok: false;
      error: string;
      field?:
        | 'dateKey'
        | 'title'
        | 'rank'
        | 'summary'
        | 'fullBio'
        | 'sourceUrl'
        | 'translations'
        | 'updatedBy';
    };

/**
 * Normalizes any app language tag (e.g. 'en', 'en-US', 'FR') into one of the 5 supported locales.
 */
export function normalizeChurchSaintBioLocale(lang?: string | null): ChurchSaintBioLocale {
  const base = (lang ?? 'vi').trim().toLowerCase().split(/[-_]/)[0];
  if ((CHURCH_SAINT_BIO_LOCALES as readonly string[]).includes(base)) {
    return base as ChurchSaintBioLocale;
  }
  return 'vi';
}

/**
 * Returns the standard localized rank label for any of the 4 liturgical ranks across all 5 languages.
 */
export function getLocalizedChurchSaintBioRank(
  rank: ChurchSaintBioRank,
  lang?: string | null
): string {
  const locale = normalizeChurchSaintBioLocale(lang);
  const table = CHURCH_SAINT_BIO_RANK_LABELS[rank];
  return table ? table[locale] : rank;
}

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
 * Sanitizes a single locale translation object, stripping unknown keys, `undefined`, `null`,
 * and non-string values while enforcing `firestore.rules` length limits.
 */
export function sanitizeChurchSaintBioTranslationEntry(
  raw: unknown,
  options?: { strictLimits?: boolean }
): { ok: true; entry: ChurchSaintBioTranslation | null } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: true, entry: null };
  }
  const obj = raw as Record<string, unknown>;
  const cleaned: ChurchSaintBioTranslation = {};

  if (typeof obj.title === 'string') {
    const val = obj.title.normalize('NFC').trim();
    if (val.length > CHURCH_SAINT_BIO_TITLE_MAX_LEN) {
      if (options?.strictLimits) {
        return {
          ok: false,
          error: `Tên lễ / vị Thánh bản dịch vượt quá ${CHURCH_SAINT_BIO_TITLE_MAX_LEN} ký tự.`,
        };
      }
      cleaned.title = val.slice(0, CHURCH_SAINT_BIO_TITLE_MAX_LEN);
    } else if (val.length > 0) {
      cleaned.title = val;
    }
  }

  if (typeof obj.rank === 'string') {
    const val = obj.rank.normalize('NFC').trim();
    if (val.length > CHURCH_SAINT_BIO_TRANSLATION_RANK_MAX_LEN) {
      if (options?.strictLimits) {
        return {
          ok: false,
          error: `Nhãn bậc lễ bản dịch vượt quá ${CHURCH_SAINT_BIO_TRANSLATION_RANK_MAX_LEN} ký tự.`,
        };
      }
      cleaned.rank = val.slice(0, CHURCH_SAINT_BIO_TRANSLATION_RANK_MAX_LEN);
    } else if (val.length > 0) {
      cleaned.rank = val;
    }
  }

  if (typeof obj.summary === 'string') {
    const val = obj.summary.normalize('NFC').trim();
    if (val.length > CHURCH_SAINT_BIO_SUMMARY_MAX_LEN) {
      if (options?.strictLimits) {
        return {
          ok: false,
          error: `Tiểu sử ngắn bản dịch vượt quá ${CHURCH_SAINT_BIO_SUMMARY_MAX_LEN} ký tự.`,
        };
      }
      cleaned.summary = val.slice(0, CHURCH_SAINT_BIO_SUMMARY_MAX_LEN);
    } else if (val.length > 0) {
      cleaned.summary = val;
    }
  }

  if (typeof obj.fullBio === 'string') {
    const val = obj.fullBio.normalize('NFC');
    if (val.length > CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN) {
      if (options?.strictLimits) {
        return {
          ok: false,
          error: `Tiểu sử đầy đủ bản dịch vượt quá ${CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN} ký tự.`,
        };
      }
      cleaned.fullBio = val.slice(0, CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN);
    } else if (val.trim().length > 0) {
      cleaned.fullBio = val;
    }
  }

  // Only keep locale entry if it has actual content (or meaningful title/summary/fullBio/rank)
  const hasAnyText = Boolean(cleaned.title || cleaned.summary || cleaned.fullBio);
  if (!hasAnyText) {
    return { ok: true, entry: null };
  }

  return { ok: true, entry: cleaned };
}

/**
 * Sanitizes the `translations` map strictly to keys `vi|en|fr|es|it` and fields `title|rank|summary|fullBio`,
 * dropping unknown keys, `undefined`, and `null` to satisfy `isValidChurchSaintBioTranslations` in `firestore.rules`.
 */
export function sanitizeChurchSaintBioTranslations(
  rawTranslations: unknown,
  options?: {
    strictLimits?: boolean;
    viSync?: {
      title: string;
      rank: ChurchSaintBioRank;
      summary: string;
      fullBio: string;
    };
  }
): { ok: true; translations: ChurchSaintBioTranslationsMap | undefined } | { ok: false; error: string } {
  if (rawTranslations === undefined || rawTranslations === null) {
    return { ok: true, translations: undefined };
  }
  if (typeof rawTranslations !== 'object' || Array.isArray(rawTranslations)) {
    return { ok: true, translations: undefined };
  }

  const source = rawTranslations as Record<string, unknown>;
  const result: ChurchSaintBioTranslationsMap = {};

  for (const locale of CHURCH_SAINT_BIO_LOCALES) {
    if (locale === 'vi' && options?.viSync) {
      const viEntry: ChurchSaintBioTranslation = {
        title: options.viSync.title,
        rank: options.viSync.rank,
        summary: options.viSync.summary,
      };
      if (options.viSync.fullBio.trim().length > 0) {
        viEntry.fullBio = options.viSync.fullBio;
      }
      result.vi = viEntry;
      continue;
    }
    if (!Object.prototype.hasOwnProperty.call(source, locale)) continue;
    const rawEntry = source[locale];
    if (rawEntry === undefined || rawEntry === null) continue;
    const checked = sanitizeChurchSaintBioTranslationEntry(rawEntry, {
      strictLimits: options?.strictLimits,
    });
    if (!checked.ok) {
      return {
        ok: false,
        error: `[${CHURCH_SAINT_BIO_LOCALE_SHORT_LABELS[locale]}] ${checked.error}`,
      };
    }
    if (checked.entry) {
      result[locale] = checked.entry;
    }
  }

  if (Object.keys(result).length === 0) {
    return { ok: true, translations: undefined };
  }
  return { ok: true, translations: result };
}

/**
 * Client-side validation matching `isValidChurchSaintBioDoc` in firestore.rules.
 * Always keeps top-level `title`, `rank`, `summary`, `fullBio` synced with `vi`.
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

  const rawViTranslation =
    input?.translations &&
    typeof input.translations === 'object' &&
    !Array.isArray(input.translations) &&
    input.translations.vi &&
    typeof input.translations.vi === 'object'
      ? (input.translations.vi as Record<string, unknown>)
      : null;

  const rawTitle =
    typeof input?.title === 'string' && input.title.trim()
      ? input.title
      : typeof rawViTranslation?.title === 'string'
        ? rawViTranslation.title
        : '';
  const title = rawTitle.normalize('NFC').trim();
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

  const rawSummary =
    typeof input?.summary === 'string' && input.summary.trim()
      ? input.summary
      : typeof rawViTranslation?.summary === 'string'
        ? rawViTranslation.summary
        : '';
  const summary = rawSummary.normalize('NFC').trim();
  if (summary.length < 1 || summary.length > CHURCH_SAINT_BIO_SUMMARY_MAX_LEN) {
    return {
      ok: false,
      field: 'summary',
      error: `Tiểu sử ngắn bắt buộc nhập (tối đa ${CHURCH_SAINT_BIO_SUMMARY_MAX_LEN} ký tự).`,
    };
  }

  const rawFullBio =
    typeof input?.fullBio === 'string'
      ? input.fullBio
      : typeof rawViTranslation?.fullBio === 'string'
        ? rawViTranslation.fullBio
        : '';
  const fullBio = rawFullBio.normalize('NFC');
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

  let sanitizedTranslations: ChurchSaintBioTranslationsMap | undefined;
  if (input?.translations !== undefined) {
    const trChecked = sanitizeChurchSaintBioTranslations(input.translations, {
      strictLimits: true,
      viSync: { title, rank, summary, fullBio },
    });
    if (!trChecked.ok) {
      return {
        ok: false,
        field: 'translations',
        error: trChecked.error,
      };
    }
    sanitizedTranslations = trChecked.translations;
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
      ...(sanitizedTranslations ? { translations: sanitizedTranslations } : {}),
      visibility: 'PUBLIC',
    },
  };
}

/**
 * Builds the exact Firestore payload accepted by `firestore.rules` for `church_saint_bios/{dateKey}`.
 * - Legacy calls without `translations` emit the exact 9 base keys.
 * - Multilingual calls sanitize `translations` strictly to `vi|en|fr|es|it` and `title|rank|summary|fullBio`,
 *   stripping any unknown keys / `undefined` / `null`, while keeping top-level fields synced with `vi`.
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

  const payload: ChurchSaintBioFirestorePayload<TTimestamp> = {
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

  if (validated.record.translations && Object.keys(validated.record.translations).length > 0) {
    payload.translations = validated.record.translations;
  }

  return payload;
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

  let sanitizedTranslations: ChurchSaintBioTranslationsMap | undefined;
  if (obj.translations && typeof obj.translations === 'object' && !Array.isArray(obj.translations)) {
    const trChecked = sanitizeChurchSaintBioTranslations(obj.translations, {
      strictLimits: false,
      viSync: {
        title: validated.record.title,
        rank: validated.record.rank,
        summary: validated.record.summary,
        fullBio: validated.record.fullBio,
      },
    });
    if (trChecked.ok && trChecked.translations) {
      sanitizedTranslations = trChecked.translations;
    }
  }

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
    ...(sanitizedTranslations ? { translations: sanitizedTranslations } : {}),
    visibility: 'PUBLIC',
    updatedBy:
      typeof obj.updatedBy === 'string' && obj.updatedBy.trim()
        ? obj.updatedBy.trim()
        : undefined,
    updatedAt,
  };
}

/**
 * Resolves localized `title`, `rank`, `summary`, and `fullBio` for a `ChurchSaintBioRecord`.
 * Priority: requested `lang` (`vi|en|fr|es|it`) -> `en` -> `vi` (top-level fields).
 */
export function resolveLocalizedChurchSaintBio(
  record: ChurchSaintBioRecord,
  lang?: string | null
): ResolvedLocalizedChurchSaintBio {
  const requestedLocale = normalizeChurchSaintBioLocale(lang);
  const translations = record.translations;

  const hasContent = (entry?: ChurchSaintBioTranslation | null): boolean => {
    if (!entry) return false;
    return Boolean(
      (entry.title && entry.title.trim()) ||
        (entry.summary && entry.summary.trim()) ||
        (entry.fullBio && entry.fullBio.trim())
    );
  };

  const buildFromLocale = (
    locale: ChurchSaintBioLocale,
    entry?: ChurchSaintBioTranslation | null
  ): ResolvedLocalizedChurchSaintBio => {
    if (locale === 'vi') {
      const viEntry = entry ?? translations?.vi;
      return {
        title: (viEntry?.title && viEntry.title.trim()) || record.title,
        rank: (viEntry?.rank && viEntry.rank.trim()) || record.rank,
        summary: (viEntry?.summary && viEntry.summary.trim()) || record.summary,
        fullBio:
          viEntry?.fullBio && viEntry.fullBio.trim() ? viEntry.fullBio : record.fullBio,
        resolvedLocale: 'vi',
        isFallback: requestedLocale !== 'vi',
      };
    }

    const fallbackEn = locale !== 'en' && hasContent(translations?.en) ? translations?.en : null;
    const resolvedTitle =
      (entry?.title && entry.title.trim()) ||
      (fallbackEn?.title && fallbackEn.title.trim()) ||
      record.title;
    const resolvedRank =
      (entry?.rank && entry.rank.trim()) ||
      getLocalizedChurchSaintBioRank(record.rank, locale);
    const resolvedSummary =
      (entry?.summary && entry.summary.trim()) ||
      (fallbackEn?.summary && fallbackEn.summary.trim()) ||
      record.summary;
    const resolvedFullBio =
      (entry?.fullBio && entry.fullBio.trim() ? entry.fullBio : '') ||
      (fallbackEn?.fullBio && fallbackEn.fullBio.trim() ? fallbackEn.fullBio : '') ||
      record.fullBio;

    return {
      title: resolvedTitle,
      rank: resolvedRank,
      summary: resolvedSummary,
      fullBio: resolvedFullBio,
      resolvedLocale: locale,
      isFallback: locale !== requestedLocale,
    };
  };

  if (requestedLocale === 'vi') {
    return buildFromLocale('vi', translations?.vi);
  }

  const directEntry = translations?.[requestedLocale];
  if (hasContent(directEntry)) {
    return buildFromLocale(requestedLocale, directEntry);
  }

  if (requestedLocale !== 'en' && hasContent(translations?.en)) {
    return buildFromLocale('en', translations?.en);
  }

  return buildFromLocale('vi', translations?.vi);
}

/**
 * Returns the ordered list of locales that have populated content on a `ChurchSaintBioRecord`.
 * `vi` is always included when top-level `title` or `summary` is populated.
 */
export function getChurchSaintBioPopulatedLocales(
  record: ChurchSaintBioRecord
): ChurchSaintBioLocale[] {
  const populated: ChurchSaintBioLocale[] = [];
  for (const locale of CHURCH_SAINT_BIO_LOCALES) {
    if (locale === 'vi') {
      if (record.title.trim() || record.summary.trim() || record.fullBio.trim()) {
        populated.push('vi');
      }
      continue;
    }
    const entry = record.translations?.[locale];
    if (
      entry &&
      ((entry.title && entry.title.trim()) ||
        (entry.summary && entry.summary.trim()) ||
        (entry.fullBio && entry.fullBio.trim()))
    ) {
      populated.push(locale);
    }
  }
  return populated;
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

  if (
    code.includes('SOLEMNITY') ||
    label.includes('lễ trọng') ||
    label.includes('solemnity') ||
    label.includes('solennité') ||
    label.includes('solemnidad') ||
    label.includes('solennità')
  ) {
    return 'Lễ Trọng';
  }
  if (
    code.includes('FEAST') ||
    label.includes('lễ kính') ||
    label.includes('feast') ||
    label.includes('fête') ||
    label.includes('fiesta') ||
    label.includes('festa')
  ) {
    return 'Lễ Kính';
  }
  if (
    code.includes('OPT_MEMORIAL') ||
    code.includes('OPTIONAL') ||
    label.includes('tự do') ||
    label.includes('optional') ||
    label.includes('facultative') ||
    label.includes('libre') ||
    label.includes('facoltativa')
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
 * Loads the last successful `church_saint_bios` cloud sync timestamp (epoch ms) from `localStorage`.
 */
export function loadChurchSaintBiosLastSyncMs(
  storage?: Pick<Storage, 'getItem'> | null
): number | null {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return null;
  try {
    const raw = target.getItem(CHURCH_SAINT_BIOS_LAST_SYNC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persists the last successful `church_saint_bios` cloud sync timestamp (epoch ms) in `localStorage`.
 */
export function saveChurchSaintBiosLastSyncMs(
  timestampMs: number = Date.now(),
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
    if (Number.isFinite(timestampMs) && timestampMs > 0) {
      target.setItem(CHURCH_SAINT_BIOS_LAST_SYNC_STORAGE_KEY, String(Math.floor(timestampMs)));
    }
  } catch {
    // Ignore restricted storage errors
  }
}

/**
 * Checks whether `church_saint_bios` has already been stored in `localStorage` (even if `{}`).
 */
export function hasChurchSaintBiosStoredCache(
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return false;
  try {
    return target.getItem(CHURCH_SAINT_BIOS_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Quota-saving TTL decision for fetching `church_saint_bios` from Firestore:
 * - If `sessionReadQuotaExhausted` is true and not forced -> skip (0 reads).
 * - If `force` or `manifestChanged` -> fetch.
 * - If no stored cache or `lastSyncedMs` is missing -> fetch.
 * - If cache is fresher than `ttlMs` (default 6h) -> skip (0 reads).
 */
export function shouldFetchChurchSaintBiosFromCloud(params: {
  lastSyncedMs: number | null;
  hasStoredCache: boolean;
  nowMs?: number;
  ttlMs?: number;
  force?: boolean;
  manifestChanged?: boolean;
  quotaExhausted?: boolean;
}): boolean {
  if (params.quotaExhausted && !params.force) {
    return false;
  }
  if (params.force || params.manifestChanged) {
    return true;
  }
  if (!params.hasStoredCache) {
    return true;
  }
  if (typeof params.lastSyncedMs !== 'number' || !Number.isFinite(params.lastSyncedMs) || params.lastSyncedMs <= 0) {
    return true;
  }
  const nowMs = params.nowMs ?? Date.now();
  const ttlMs = params.ttlMs ?? CHURCH_SAINT_BIOS_SYNC_TTL_MS;
  return nowMs - params.lastSyncedMs >= ttlMs;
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
  skippedByTtl?: boolean;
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
 * Searches and filters `church_saint_bios` for Admin UI (matches title, summary, localized fields, MM-DD + month filter).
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
    const translatedChunks = item.translations
      ? Object.values(item.translations)
          .map((tr) => `${tr?.title ?? ''} ${tr?.rank ?? ''} ${tr?.summary ?? ''}`)
          .join(' ')
      : '';
    const haystack = `${item.dateKey} ${item.title} ${item.summary} ${item.rank} ${translatedChunks}`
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
