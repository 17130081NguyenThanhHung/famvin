/**
 * Local Data Schema Versioning & Default Branch Priority Helper.
 *
 * Bump `DATA_SCHEMA_VERSION` whenever built-in liturgical calendar feasts,
 * seasonal rubrics, or default catalog items are updated in source code.
 * Returning PWA / browser sessions whose stored schema version is older will
 * automatically refresh built-in liturgical defaults in IndexedDB, overlay
 * Firestore Cloud edits, and ensure the Vincentian CM branch default is active.
 */

export const DATA_SCHEMA_VERSION = '2026.12.28.1';
export const BRANCH_MIGRATION_SCHEMA_VERSION = '2026.12.17.1';
declare const __APP_BUILD_ID__: string | undefined;
export const APP_BUILD_ID: string =
  typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.length > 0
    ? __APP_BUILD_ID__
    : DATA_SCHEMA_VERSION;
export const APP_BUILD_ID_STORAGE_KEY = 'vincentian_app_build_id_v1';
export const DATA_VERSION = DATA_SCHEMA_VERSION;
export const DEFAULT_VINCENTIAN_BRANCH_CODE = 'CM';
export const VISIBLE_VINCENTIAN_BRANCH_CODES = ['CM', 'DC'] as const;
export type VisibleVincentianBranchCode = (typeof VISIBLE_VINCENTIAN_BRANCH_CODES)[number];

export function isVisibleVincentianBranchCode(
  code: string | null | undefined
): code is VisibleVincentianBranchCode {
  return typeof code === 'string' && (VISIBLE_VINCENTIAN_BRANCH_CODES as readonly string[]).includes(code);
}

export const DATA_SCHEMA_STORAGE_KEY = 'vincentian_data_schema_version_v1';
export const PENDING_AUTO_UPDATE_TOAST_KEY = 'vincentian_pending_auto_update_toast_v1';
export const AUTO_UPDATE_NOTICE_EVENT = 'vincentian-auto-update-notice';

export type AutoUpdateNoticeReason =
  | 'schema_upgrade'
  | 'sw_update'
  | 'manual_sync'
  | 'cloud_sync'
  | 'static_sync';

export interface AutoUpdateNoticePayload {
  reason: AutoUpdateNoticeReason;
  schemaVersion: string;
}

/**
 * Compares two dot-separated numeric schema versions (e.g. "2026.12.10.1" vs "2026.12.10.2").
 * Returns -1 if a < b, 0 if equal, 1 if a > b. Missing/invalid values sort below valid versions.
 */
export function compareDataSchemaVersion(
  a: string | null | undefined,
  b: string | null | undefined
): -1 | 0 | 1 {
  const parseParts = (raw: string | null | undefined): number[] | null => {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parts = trimmed.split('.').map((seg) => Number(seg));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
    return parts;
  };

  const partsA = parseParts(a);
  const partsB = parseParts(b);
  if (!partsA && !partsB) return 0;
  if (!partsA) return -1;
  if (!partsB) return 1;

  const maxLen = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < maxLen; i += 1) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (numA < numB) return -1;
    if (numA > numB) return 1;
  }
  return 0;
}

/**
 * Returns true if the stored schema version is absent or older than the current code schema version.
 */
export function needsDataSchemaUpgrade(
  storedVersion: string | null | undefined,
  targetVersion: string = DATA_SCHEMA_VERSION
): boolean {
  return compareDataSchemaVersion(storedVersion, targetVersion) < 0;
}

export function loadStoredDataSchemaVersion(
  storage?: Pick<Storage, 'getItem'> | null
): string | null {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return null;
  try {
    const raw = target.getItem(DATA_SCHEMA_STORAGE_KEY)?.trim();
    return raw || null;
  } catch {
    return null;
  }
}

export function saveStoredDataSchemaVersion(
  version: string = DATA_SCHEMA_VERSION,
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
    target.setItem(DATA_SCHEMA_STORAGE_KEY, version);
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function loadStoredAppBuildId(
  storage?: Pick<Storage, 'getItem'> | null
): string | null {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return null;
  try {
    const raw = target.getItem(APP_BUILD_ID_STORAGE_KEY)?.trim();
    return raw || null;
  } catch {
    return null;
  }
}

export function saveStoredAppBuildId(
  buildId: string = APP_BUILD_ID,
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
    target.setItem(APP_BUILD_ID_STORAGE_KEY, buildId);
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

const STALE_LITURGICAL_CACHE_KEY_RE =
  /^(?:vincentian_liturgy_cache|liturgy_hour_cache|kpv_book_cache|vincentian_day_cache)/i;

/**
 * Clears stale liturgical computation caches from localStorage/sessionStorage on schema upgrade
 * while strictly preserving user bookmarks, typography preferences, auth state, and all
 * Vincentian Family Saint records (stored in IndexedDB / Firestore Cloud).
 */
export function clearStaleLocalStorageLiturgicalCaches(
  storage?: Storage | null
): number {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return 0;
  let removed = 0;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < target.length; i += 1) {
      const k = target.key(i);
      if (k && STALE_LITURGICAL_CACHE_KEY_RE.test(k)) {
        keysToRemove.push(k);
      }
    }
    for (const key of keysToRemove) {
      target.removeItem(key);
      removed += 1;
    }
  } catch {
    // Ignore storage access errors in restricted modes
  }
  return removed;
}

/**
 * Resolves the effective Vincentian branch on first boot or after a schema update:
 * - First-time visitors always start on "CM" (Tu Hội Truyền Giáo / Gia Đình Vinh Sơn)
 * - Returning users upgrading from an older schema version automatically default to "CM"
 *   so Vincentian proper feasts (e.g. 10/12 Bl. Marc Antonio Durando) are visible immediately
 * - Explicit branch selections made on the current schema version are preserved cleanly
 */
export function resolveEffectiveBranchCode(input: {
  savedBranchCode?: string | null;
  savedBranchSchemaVersion?: string | null;
  validBranchCodes?: readonly string[];
  targetSchemaVersion?: string;
}): { branchCode: string; migratedToDefault: boolean } {
  const targetSchema = input.targetSchemaVersion ?? BRANCH_MIGRATION_SCHEMA_VERSION;
  const rawCode = typeof input.savedBranchCode === 'string' ? input.savedBranchCode.trim() : '';

  if (!rawCode) {
    return { branchCode: DEFAULT_VINCENTIAN_BRANCH_CODE, migratedToDefault: true };
  }

  if (
    Array.isArray(input.validBranchCodes) &&
    input.validBranchCodes.length > 0 &&
    !input.validBranchCodes.includes(rawCode)
  ) {
    return { branchCode: DEFAULT_VINCENTIAN_BRANCH_CODE, migratedToDefault: true };
  }

  if (needsDataSchemaUpgrade(input.savedBranchSchemaVersion, targetSchema)) {
    return {
      branchCode: DEFAULT_VINCENTIAN_BRANCH_CODE,
      migratedToDefault: rawCode !== DEFAULT_VINCENTIAN_BRANCH_CODE,
    };
  }

  return { branchCode: rawCode, migratedToDefault: false };
}

export function markPendingAutoUpdateNotice(
  reason: AutoUpdateNoticeReason,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  if (!target) return;
  try {
    const payload: AutoUpdateNoticePayload = {
      reason,
      schemaVersion: DATA_SCHEMA_VERSION,
    };
    target.setItem(PENDING_AUTO_UPDATE_TOAST_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function consumePendingAutoUpdateNotice(
  storage?: Pick<Storage, 'getItem' | 'removeItem'> | null
): AutoUpdateNoticePayload | null {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  if (!target) return null;
  try {
    const raw = target.getItem(PENDING_AUTO_UPDATE_TOAST_KEY);
    if (!raw) return null;
    target.removeItem(PENDING_AUTO_UPDATE_TOAST_KEY);
    const parsed = JSON.parse(raw) as Partial<AutoUpdateNoticePayload>;
    if (
      parsed &&
      (parsed.reason === 'schema_upgrade' ||
        parsed.reason === 'sw_update' ||
        parsed.reason === 'manual_sync' ||
        parsed.reason === 'cloud_sync' ||
        parsed.reason === 'static_sync')
    ) {
      return {
        reason: parsed.reason,
        schemaVersion:
          typeof parsed.schemaVersion === 'string' ? parsed.schemaVersion : DATA_SCHEMA_VERSION,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function emitAutoUpdateNotice(reason: AutoUpdateNoticeReason): void {
  if (typeof window === 'undefined') return;
  const detail: AutoUpdateNoticePayload = {
    reason,
    schemaVersion: DATA_SCHEMA_VERSION,
  };
  window.dispatchEvent(new CustomEvent<AutoUpdateNoticePayload>(AUTO_UPDATE_NOTICE_EVENT, { detail }));
}

export function formatAutoUpdateToastMessage(
  reason: AutoUpdateNoticeReason,
  lang: string
): string {
  switch (lang) {
    case 'en':
      if (reason === 'sw_update') return 'Updated to the latest app version & liturgical data';
      if (reason === 'cloud_sync') return 'Synced the latest data from Cloud';
      if (reason === 'static_sync') return 'Updated with new liturgical data';
      return 'Updated to the latest liturgical data';
    case 'fr':
      if (reason === 'sw_update') return 'Application et données liturgiques mises à jour';
      if (reason === 'cloud_sync') return 'Dernières données synchronisées depuis le Cloud';
      if (reason === 'static_sync') return 'Nouvelles données mises à jour';
      return 'Données liturgiques mises à jour';
    case 'es':
      if (reason === 'sw_update') return 'Aplicación y datos litúrgicos actualizados';
      if (reason === 'cloud_sync') return 'Últimos datos sincronizados desde la Nube';
      if (reason === 'static_sync') return 'Se actualizaron los nuevos datos';
      return 'Datos litúrgicos más recientes actualizados';
    case 'it':
      if (reason === 'sw_update') return 'App e dati liturgici aggiornati all’ultima versione';
      if (reason === 'cloud_sync') return 'Ultimi dati sincronizzati dal Cloud';
      if (reason === 'static_sync') return 'Nuovi dati aggiornati';
      return 'Dati liturgici aggiornati all’ultima versione';
    default:
      if (reason === 'sw_update') return 'Đã cập nhật phiên bản & dữ liệu phụng vụ mới nhất';
      if (reason === 'cloud_sync') return 'Đã tự động đồng bộ dữ liệu mới nhất từ Cloud';
      if (reason === 'static_sync') return 'Đã cập nhật dữ liệu mới';
      return 'Đã cập nhật dữ liệu phụng vụ mới nhất';
  }
}
